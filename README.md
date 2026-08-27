# Arus

Finance tracker berbasis Next.js dengan Google Sheets sebagai sumber data. User login
melalui Google lalu dapat membuat Sheet baru dengan format aplikasi atau menghubungkan
Sheet miliknya sendiri.

## Fitur awal

- Google OAuth melalui Auth.js, tanpa passcode atau password lokal.
- Token akses dan refresh token Google dienkripsi AES-256-GCM di server.
- Mode **Aplikasi**: aplikasi membuat Sheet baru langsung di Drive pengguna.
- Mode **Sheet Sendiri**: pengguna memasukkan URL/ID Sheet, lalu strukturnya divalidasi.
- Ringkasan saldo, pemasukan, pengeluaran, dan transaksi terbaru.
- Dukungan tipe transaksi `Pemasukan`, `Pengeluaran`, dan `Tabungan`.
- Input transaksi langsung ke tab `Catatan Transaksi` pada template aplikasi.
- Editor anggaran bulanan dari web untuk lima tahun, termasuk total dan sisa alokasi
  berbasis nol; data ditulis langsung ke tab `Perencanaan Anggaran`.
- Disconnect hanya menghapus koneksi aplikasi dan tidak menghapus Sheet user.

## Google OAuth Setup

1. Aktifkan **Google Sheets API** dan **Google Drive API** di Google Cloud project.
2. Di Google Auth Platform, tambahkan scope:
   - `openid`
   - `email`
   - `profile`
   - `https://www.googleapis.com/auth/drive.file`
   - `https://www.googleapis.com/auth/spreadsheets`
3. Buat OAuth Client bertipe **Web application**.
4. Tambahkan redirect URI development:

   ```text
   http://localhost:3000/api/auth/callback/google
   ```

5. Jika app masih berstatus Testing, masukkan akun yang digunakan ke **Test users**.
6. Salin `.env.example` ke `.env` dan isi semua nilainya:

   ```dotenv
   AUTH_GOOGLE_ID=xxx.apps.googleusercontent.com
   AUTH_GOOGLE_SECRET=xxx
   AUTH_SECRET=hasilkan-dengan-openssl-rand-hex-32
   ```

Jangan memberi prefix `NEXT_PUBLIC_` pada secret mana pun.

## Menjalankan aplikasi

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>.

## Schema Google Sheet

Mode Aplikasi mengimpor aset privat `templates/personal-budgeting-template.xlsx` ke
Drive user dan mengonversinya menjadi Google Spreadsheet. Tab `READ ME!` langsung
dihapus, data transaksi dan anggaran contoh dikosongkan, tahun awal diubah ke tahun
berjalan, sedangkan format, formula, rentang bernama, dropdown, dan grafik dipertahankan.

| Tab | Fungsi |
|---|---|
| `PENGATURAN` | Tahun awal serta kategori Pemasukan, Pengeluaran, dan Tabungan |
| `Perencanaan Anggaran` | Perencanaan bulanan untuk lima tahun |
| `Catatan Transaksi` | Input transaksi pada kolom C, E, dan G–I mulai baris 10 |
| `Dasbor` | Ringkasan dan grafik berdasarkan tahun/bulan terpilih |
| `Perhitungan`, `Daftar Bantuan` | Formula pendukung yang tetap disembunyikan |

Template menyediakan baris transaksi 10–3000 atau maksimum 2.991 transaksi. Web dan
Google Sheet menggunakan istilah Bahasa Indonesia yang sama. Editor anggaran web menulis
hanya sel kategori pada bulan yang dipilih. Baris total, formula sisa alokasi, rentang
bernama, dan Dasbor tidak ditimpa oleh aplikasi.

Sheet versi lama berbahasa Inggris tetap dapat dibaca. Dashboard menampilkan tindakan
migrasi satu kali yang membuat file cadangan di Google Drive sebelum menerjemahkan nama
tab, kategori bawaan, dropdown, dan teks formula.

Mode **Sheet Sendiri** menerima format perencanaan di atas maupun format datar lama
(`Transaksi`, `Kategori`, `Anggaran Bulanan`, dan `Dashboard`) setelah tab dan header
berhasil divalidasi.

## Keamanan dan deployment

Pada versi awal, metadata user dan token terenkripsi disimpan di
`data/private-store.json` dengan permission file `0600`. Nilai mentah token tidak pernah
dikirim ke Client Component atau respons browser.

Penyimpanan file lokal ini ditujukan untuk development atau satu server persisten. Sebelum
deploy ke Vercel, Cloudflare Workers, atau arsitektur multi-instance, pindahkan store ke
database persisten/secret storage yang mendukung transaksi. Jangan mengganti `AUTH_SECRET`
tanpa migrasi karena token lama tidak akan bisa didekripsi.

## Pemeriksaan

```bash
npm run lint
npx tsc --noEmit
npm run build
```
