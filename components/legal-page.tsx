import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";

export function LegalPage({
  title,
  description,
  updatedAt,
  children,
}: {
  title: string;
  description: string;
  updatedAt: string;
  children: ReactNode;
}) {
  return (
    <main className="legal-shell">
      <nav className="legal-nav" aria-label="Navigasi legal">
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
        <Link className="legal-back-link" href="/">
          Kembali ke beranda
        </Link>
      </nav>

      <article className="legal-document">
        <header className="legal-header">
          <span className="eyebrow">Dokumen legal</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <time dateTime="2026-08-27">Terakhir diperbarui: {updatedAt}</time>
        </header>
        <div className="legal-content">{children}</div>
      </article>

      <footer className="legal-footer">
        <span>© 2026 Arus</span>
        <div>
          <Link href="/privacy">Kebijakan Privasi</Link>
          <Link href="/terms">Ketentuan Layanan</Link>
        </div>
      </footer>
    </main>
  );
}
