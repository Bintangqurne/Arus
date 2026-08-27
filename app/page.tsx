import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";

import { auth } from "@/auth";
import { loginWithGoogle } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function Home() {
  const session = await auth();

  return (
    <main className="landing-shell">
      <nav className="landing-nav">
        <Link className="brand" href="/">
          <Image
            alt="Logo Arus"
            className="brand-logo"
            height={1254}
            priority
            src="/logo/Arus.png?v=20260827-2"
            width={1254}
          />
          Arus
        </Link>
        {session?.user ? (
          <Link className="button button-secondary" href="/dashboard">
            Buka dashboard
          </Link>
        ) : (
          <Link className="text-link" href="/login">
            Masuk
          </Link>
        )}
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Finance tracker milik Anda</span>
          <h1>Catat keuangan tanpa menyerahkan data Anda.</h1>
          <p>
            Dasbor sederhana yang menyimpan transaksi langsung di Google Sheet
            milik Anda. Mudah digunakan, tetap bisa dibuka dan diedit kapan saja.
          </p>
          {session?.user ? (
            <Link className="button button-primary" href="/dashboard">
              Lanjut ke dashboard
            </Link>
          ) : (
            <form action={loginWithGoogle}>
              <SubmitButton pendingLabel="Menghubungkan...">
                Masuk dengan Google
              </SubmitButton>
            </form>
          )}
          <small>Tanpa password tambahan. Tanpa data transaksi di browser.</small>
        </div>

        <div className="hero-panel" aria-label="Ringkasan fitur">
          <div className="mini-card accent-card">
            <span>Data utama</span>
            <strong>Google Sheets</strong>
            <p>File tetap berada di Google Drive akun Anda.</p>
          </div>
          <div className="mini-grid">
            <div className="mini-card">
              <span>Akses</span>
              <strong>Google OAuth</strong>
            </div>
            <div className="mini-card">
              <span>Penyimpanan</span>
              <strong>2 pilihan</strong>
            </div>
          </div>
          <div className="security-note">
            <span className="status-dot" />
            Token Google dienkripsi dan hanya diproses di server
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <span>© 2026 Arus</span>
        <div>
          <Link href="/privacy">Kebijakan Privasi</Link>
          <Link href="/terms">Ketentuan Layanan</Link>
        </div>
      </footer>
    </main>
  );
}
