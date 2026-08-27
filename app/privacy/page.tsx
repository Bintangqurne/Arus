import type { Metadata } from "next";

import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Kebijakan privasi aplikasi Arus.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      description="Dokumen ini menjelaskan cara Arus mengakses, menggunakan, menyimpan, dan melindungi data Anda."
      updatedAt="27 Agustus 2026"
    >
      <section>
        <h2>1. Ringkasan</h2>
        <p>
          Arus adalah aplikasi pencatatan keuangan pribadi yang membantu Anda
          mencatat transaksi dan anggaran menggunakan Google Sheet milik Anda.
          Spreadsheet tetap berada di akun Google Anda.
        </p>
      </section>

      <section>
        <h2>2. Data yang kami akses</h2>
        <p>Saat Anda masuk dengan Google, aplikasi dapat mengakses:</p>
        <ul>
          <li>Nama, alamat email, dan ID akun Google untuk autentikasi.</li>
          <li>
            Google Sheet yang Anda buat melalui aplikasi atau yang Anda hubungkan
            untuk membaca, membuat, dan memperbarui data keuangan.
          </li>
          <li>
            Token akses dan refresh token Google agar aplikasi dapat menjalankan
            fitur yang Anda izinkan tanpa meminta login ulang terus-menerus.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Cara data digunakan</h2>
        <p>Data Google Anda hanya digunakan untuk fitur yang terlihat di aplikasi:</p>
        <ul>
          <li>Membuat template Google Sheet keuangan di Google Drive Anda.</li>
          <li>Menghubungkan dan memvalidasi Google Sheet yang Anda pilih.</li>
          <li>Membaca transaksi untuk menampilkan ringkasan, grafik, dan anggaran.</li>
          <li>Menulis transaksi dan anggaran yang Anda simpan dari aplikasi.</li>
        </ul>
        <p>
          Kami tidak menjual data, memakai data untuk iklan, atau membagikan data
          keuangan Anda kepada pihak ketiga untuk tujuan yang tidak berkaitan dengan
          fungsi aplikasi.
        </p>
      </section>

      <section>
        <h2>4. Penyimpanan dan keamanan</h2>
        <p>
          Data transaksi utama tetap tersimpan di Google Sheet Anda. Arus hanya
          menyimpan informasi koneksi yang diperlukan dan token Google dalam bentuk
          terenkripsi di server. Token tidak dikirim ke JavaScript browser.
        </p>
        <p>
          Kami menerapkan langkah pengamanan yang wajar untuk melindungi data. Namun,
          tidak ada sistem internet yang dapat dijamin sepenuhnya bebas risiko.
        </p>
      </section>

      <section>
        <h2>5. Berbagi data</h2>
        <p>
          Arus berkomunikasi dengan layanan Google hanya untuk menjalankan fitur
          yang Anda minta. Data dapat diproses oleh penyedia infrastruktur hosting
          yang digunakan untuk menjalankan aplikasi, semata-mata untuk menyediakan
          layanan ini. Kami tidak menjual atau menyewakan data pribadi Anda.
        </p>
      </section>

      <section>
        <h2>6. Pilihan dan kontrol Anda</h2>
        <ul>
          <li>
            Anda dapat memutuskan koneksi Sheet dari halaman Google Sheet. Tindakan
            ini tidak menghapus file yang ada di Google Drive Anda.
          </li>
          <li>
            Anda dapat mencabut izin aplikasi kapan saja melalui halaman keamanan
            akun Google Anda.
          </li>
          <li>
            Untuk meminta penghapusan data koneksi yang tersimpan di aplikasi,
            hubungi kami melalui email di bawah.
          </li>
        </ul>
      </section>

      <section>
        <h2>7. Cookie</h2>
        <p>
          Kami menggunakan cookie sesi yang diperlukan untuk menjaga proses masuk
          dan keamanan autentikasi. Cookie tersebut tidak digunakan untuk iklan
          berbasis perilaku.
        </p>
      </section>

      <section>
        <h2>8. Perubahan kebijakan</h2>
        <p>
          Kami dapat memperbarui kebijakan ini apabila fitur atau cara pemrosesan
          data berubah. Versi terbaru akan selalu tersedia di halaman ini.
        </p>
      </section>

      <section>
        <h2>9. Hubungi kami</h2>
        <p>
          Untuk pertanyaan, permintaan data, atau keluhan terkait privasi, hubungi
          <a href="mailto:bintangqurne7@gmail.com">bintangqurne7@gmail.com</a>.
        </p>
      </section>
    </LegalPage>
  );
}
