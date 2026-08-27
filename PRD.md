# PRD: Finance Tracker Web App (Google Sheets & BYOB)

**Status:** Draft
**Versi:** 0.1
**Penulis:** Ayat
**Tanggal:** 27 Agustus 2026

---

## 1. Latar Belakang & Masalah

Banyak orang mencatat keuangan pribadi di Google Sheets karena fleksibel dan gratis, tapi:
- Input manual di Sheets kurang nyaman di HP.
- Tidak ada dashboard visual otomatis tanpa setup formula/chart sendiri.
- Tools finance-tracker yang ada kebanyakan "vendor lock-in" — data disimpan di server pihak ketiga, user tidak bisa pegang kendali penuh atas datanya.

**Peluang:** web app pencatat keuangan dengan tampilan dashboard yang bagus, tapi datanya tetap ada di tempat yang dikontrol user sendiri (Google Sheets pribadi atau database pribadi), bukan di server milik developer.

## 2. Tujuan Produk

- User bisa mencatat & memantau keuangan pribadi lewat web app dengan tampilan modern.
- Login hanya melalui akun Google; aplikasi tidak menyediakan passcode, PIN, atau password lokal.
- Data tetap "dimiliki" user: tersimpan di Google Sheet pada Drive mereka sendiri, baik yang dibuat aplikasi maupun Sheet yang sudah dimiliki user.
- Tidak perlu setup rumit untuk user awam (default: connect Google, otomatis dapat Sheet siap pakai).
- Tersedia opsi menghubungkan Google Sheet sendiri untuk user yang sudah memiliki pencatatan.

## 3. Target Pengguna

| Persona | Kebutuhan |
|---|---|
| User awam | Login cepat, langsung dapat Sheet + dashboard siap pakai, tanpa setup teknis |
| User teknis / power user | Mau kontrol penuh dan menghubungkan Google Sheet miliknya sendiri |

## 4. Scope

### 4.1 MVP (Fase 1)
- [ ] Login eksklusif via Google OAuth (tanpa shared passcode/PIN)
- [ ] Pilihan penyimpanan: buat Sheet baru dengan format aplikasi atau hubungkan Sheet sendiri
- [ ] Penyediaan otomatis: impor template anggaran menjadi Google Sheet langsung di Drive pengguna
- [ ] Tambah transaksi pemasukan, pengeluaran, dan tabungan dari web, tersimpan ke Sheet user
- [ ] Kategori awal tersimpan di tab PENGATURAN pada Sheet
- [ ] Atur anggaran Pemasukan, Pengeluaran, dan Tabungan per bulan langsung dari web
- [ ] Dasbor ringkas: total saldo, pemasukan, pengeluaran, dan transaksi terbaru
- [ ] Sinkronisasi dua arah dasar: perubahan di web ✅ ke Sheet; perubahan manual di Sheet ✅ (refresh saat load) ke web

### 4.2 Fase 2 — Penyempurnaan
- [ ] Kelola kategori dan anggaran dari web
- [ ] Edit/hapus transaksi dengan penanganan konflik perubahan manual di Sheet
- [ ] Grafik Dasbor per kategori dan tren bulanan
- [ ] Import data dan migrasi schema Sheet versi lama
- [ ] Penyimpanan metadata/token terenkripsi di database persisten untuk deployment multi-instance

### 4.3 Di luar scope (untuk sekarang)
- Login dengan passcode/PIN, email-password, atau metode autentikasi selain Google
- Service Account JSON atau connection string database milik user
- Backend selain Google Sheets
- Multi-user/shared household finance (kolaborasi banyak akun ke satu Sheet)
- Import otomatis dari rekening bank / e-wallet
- Aplikasi mobile native

## 5. User Flow Utama

**Flow A — User baru (mode default/managed):**
1. User buka web app → klik "Login with Google"
2. OAuth consent (scope: Sheets + Drive terbatas)
3. Sistem cek: user sudah punya Sheet terhubung? Belum → user memilih membuat Sheet baru atau menghubungkan Sheet sendiri
4. Sheet ID disimpan (dikaitkan ke akun user)
5. Redirect ke dashboard, data kosong/siap diisi

**Flow B — User pilih Sheet sendiri:**
1. User pilih mode "Sheet Sendiri" di Settings
2. User memasukkan URL atau Spreadsheet ID; tidak ada input Service Account JSON
3. Backend menggunakan grant OAuth user yang disimpan terenkripsi untuk mengetes akses
4. Sistem memvalidasi tab dan seluruh header wajib
5. Jika sukses → Sheet ID dikaitkan ke user dan mode aktif

## 5.1 Cara Menghubungkan Sheet (Google Sheets API)

Schema managed dibuat dengan mengunggah asset `.xlsx` privat melalui Drive API dan mengonversinya menjadi Google Spreadsheet milik user. Setelah konversi, tab `READ ME!` dihapus dan data dummy dikosongkan tanpa menghapus formula atau format.

**Struktur tab & kolom (tetap, dipakai kode):**

| Tab | Kolom | Keterangan |
|---|---|---|
| `PENGATURAN` | D:F | Tahun awal dan kategori Pemasukan, Pengeluaran, Tabungan |
| `Perencanaan Anggaran` | C:BU | Anggaran bulanan untuk lima tahun dan total per tahun |
| `Catatan Transaksi` | C: Tanggal, E: Tipe, G: Kategori, H: Catatan, I: Jumlah, J: Saldo | Data mulai baris 10; kolom J berisi formula dan tidak ditulis aplikasi |
| `Dasbor` | — | Ringkasan, filter periode, format bersyarat, dan empat grafik |
| `Perhitungan`, `Daftar Bantuan` | — | Formula pendukung; disembunyikan dari pengguna |

**Alur teknis per mode:**

1. **Mode Managed (default)**
   - Saat user connect pertama kali, gunakan OAuth grant user untuk mengunggah template dan mengonversinya menjadi Google Spreadsheet di Drive user.
   - Hapus `READ ME!`, bersihkan transaksi/anggaran contoh, atur tahun awal ke tahun berjalan, lalu simpan `sheet_id` dan versi format.
   - Baca/tulis memakai rentang eksplisit di `Catatan Transaksi`; aplikasi hanya menulis kolom input dan tidak menyentuh kolom Saldo.
   - Editor anggaran menulis sel kategori per bulan di `Perencanaan Anggaran` dan tidak menyentuh baris Total atau formula.

2. **Mode Sheet Sendiri**
   - User memasukkan URL/ID Sheet yang dapat diakses oleh akun Google yang sedang login.
   - Backend memanggil Sheets API dengan grant OAuth user yang telah dienkripsi di server; user tidak menyerahkan private key atau token melalui form.
   - Struktur tab/kolom wajib cocok dengan schema budgeting atau schema flat lama.
   - Sebelum diaktifkan, backend mendeteksi schema dan memvalidasi tab serta header wajib. Jika tidak cocok, koneksi ditolak.

**Kenapa perlu strict di struktur ini:** backend menggunakan range dan urutan kolom eksplisit. Jika user menyisipkan kolom atau mengubah nama tab, data dapat terbaca sebagai field yang salah. Template budgeting membatasi transaksi pada baris 10–3000; aplikasi menolak transaksi baru dengan pesan yang jelas jika kapasitas 2.991 transaksi sudah penuh.

## 6. Kebutuhan Teknis (High-Level)

- **Frontend:** Next.js
- **Auth:** Google OAuth 2.0 (NextAuth/Auth.js) sebagai satu-satunya metode login sekaligus grant akses ke Sheet user.
- **Data access layer:** modul server-only; setiap operasi memverifikasi session dan kepemilikan konfigurasi storage user
- **Hosting:** Cloudflare Pages/Workers (atau Vercel) — evaluasi lebih lanjut
- **Enkripsi kredensial:** OAuth access/refresh token dienkripsi AES-256-GCM at-rest dengan key turunan dari secret server dan tidak pernah dikirim ke client
- **Template Sheet:** PENGATURAN, Perencanaan Anggaran, Catatan Transaksi, Dasbor, Perhitungan, dan Daftar Bantuan; tanpa tab README pada hasil penyediaan

## 7. Data Model (ringkas)

**Transaksi**
- id virtual/baris, tanggal, jumlah, tipe (income/expense/savings), kategori, catatan

**Kategori**
- id, nama, tipe

**User Settings (di sistem kamu, bukan di Sheet)**
- user_id, storage_type (`managed`/`own`), sheet_id, google_tokens_encrypted, created_at

## 8. Metrik Keberhasilan

- % user yang berhasil menyelesaikan onboarding (login → Sheet ter-provision) tanpa error
- Rata-rata jumlah transaksi tercatat per user per minggu
- % user yang memilih menghubungkan Sheet sendiri
- Waktu load dashboard (target < 2 detik untuk kapasitas awal 299 transaksi)

## 9. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| Google Sheets API punya rate limit | Cache di server, batching write, debounce input |
| User menghubungkan Sheet dengan schema salah | Test connection wajib sebelum aktif; validasi seluruh header |
| Token OAuth bocor | AES-256-GCM at-rest, modul server-only, jangan masukkan token ke session/client props |
| User mencabut grant Google | Tampilkan permintaan login ulang tanpa menghapus Sheet atau metadata user |
| OAuth consent screen butuh verifikasi Google jika scope sensitif & user banyak | Ajukan verifikasi lebih awal, atau batasi ke "unverified app" untuk testing/small user base dulu |

## 10. Milestone (usulan)

1. **M1:** Setup project, Google OAuth, schema Sheet, dan create-on-connect
2. **M2:** Tambah transaksi + dashboard dasar + mode Sheet Sendiri
3. **M3:** Edit/hapus transaksi, kategori, anggaran, dan chart
4. **M4:** Pindahkan metadata/token terenkripsi ke database persisten + polish UI/UX
5. **M5:** Testing, deploy, verifikasi OAuth Google, dan dokumentasi user

---

*Catatan: dokumen ini draft awal — bagian scope MVP, nama produk, dan pilihan hosting masih bisa disesuaikan sebelum eksekusi.*
