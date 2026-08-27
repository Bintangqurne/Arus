import type { Metadata } from "next";

import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Ketentuan Layanan",
  description: "Ketentuan penggunaan aplikasi Arus.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Ketentuan Layanan"
      description="Ketentuan ini mengatur penggunaan aplikasi Arus dan fitur integrasi Google Sheet-nya."
      updatedAt="27 Agustus 2026"
    >
      <section>
        <h2>1. Penerimaan ketentuan</h2>
        <p>
          Dengan mengakses atau menggunakan Arus, Anda menyetujui ketentuan ini
          dan Kebijakan Privasi kami. Jika Anda tidak menyetujuinya, jangan gunakan
          aplikasi ini.
        </p>
      </section>

      <section>
        <h2>2. Layanan</h2>
        <p>
          Arus menyediakan alat untuk mencatat transaksi, merencanakan anggaran,
          dan melihat ringkasan keuangan melalui Google Sheet milik pengguna. Layanan
          ini bukan nasihat keuangan, investasi, pajak, hukum, atau akuntansi.
        </p>
      </section>

      <section>
        <h2>3. Akun Google dan izin</h2>
        <p>
          Anda masuk menggunakan akun Google dan memberikan izin yang diperlukan
          untuk fitur Google Sheet. Anda bertanggung jawab menjaga keamanan akun
          Google serta memastikan bahwa Anda berhak menggunakan setiap Spreadsheet
          yang dihubungkan ke aplikasi.
        </p>
        <p>
          Anda dapat mencabut izin aplikasi melalui pengaturan keamanan akun Google.
          Pencabutan izin dapat membuat fitur sinkronisasi tidak lagi berfungsi.
        </p>
      </section>

      <section>
        <h2>4. Data dan tanggung jawab pengguna</h2>
        <p>
          Anda tetap pemilik dan pengendali data yang tersimpan di Google Sheet Anda.
          Anda bertanggung jawab atas ketepatan transaksi, pengaturan akses berbagi
          Spreadsheet, cadangan data, dan keputusan yang dibuat berdasarkan data
          tersebut.
        </p>
      </section>

      <section>
        <h2>5. Penggunaan yang diperbolehkan</h2>
        <p>Anda setuju untuk tidak:</p>
        <ul>
          <li>Menggunakan layanan untuk tindakan yang melanggar hukum.</li>
          <li>Mencoba mengakses akun, Sheet, atau sistem pengguna lain tanpa izin.</li>
          <li>Mengganggu, membebani, atau merusak keamanan layanan.</li>
          <li>Menggunakan layanan untuk menyimpan atau menyebarkan konten berbahaya.</li>
        </ul>
      </section>

      <section>
        <h2>6. Ketersediaan dan perubahan layanan</h2>
        <p>
          Kami berupaya menjaga layanan tetap tersedia, tetapi tidak menjamin layanan
          akan selalu bebas gangguan atau kesalahan. Kami dapat memperbarui, mengubah,
          atau menghentikan bagian dari layanan apabila diperlukan.
        </p>
      </section>

      <section>
        <h2>7. Batasan tanggung jawab</h2>
        <p>
          Sejauh diizinkan oleh hukum, Arus tidak bertanggung jawab atas kerugian
          yang timbul dari kesalahan pencatatan, perubahan atau kehilangan data di
          Google Sheet, gangguan layanan Google, maupun keputusan finansial yang Anda
          buat berdasarkan informasi aplikasi.
        </p>
      </section>

      <section>
        <h2>8. Layanan Google</h2>
        <p>
          Penggunaan fitur Google oleh aplikasi ini juga tunduk pada ketentuan dan
          kebijakan Google yang berlaku. Arus menggunakan data Google hanya untuk
          menyediakan fungsi yang dijelaskan dalam Kebijakan Privasi.
        </p>
      </section>

      <section>
        <h2>9. Perubahan ketentuan</h2>
        <p>
          Kami dapat memperbarui ketentuan ini dari waktu ke waktu. Ketentuan terbaru
          akan dipublikasikan pada halaman ini dan berlaku sejak tanggal pembaruan
          yang tercantum.
        </p>
      </section>

      <section>
        <h2>10. Kontak</h2>
        <p>
          Jika Anda memiliki pertanyaan tentang ketentuan ini, hubungi
          <a href="mailto:bintangqurne7@gmail.com">bintangqurne7@gmail.com</a>.
        </p>
      </section>
    </LegalPage>
  );
}
