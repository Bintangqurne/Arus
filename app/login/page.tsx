import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";

import { loginWithGoogle } from "@/app/actions";
import { auth } from "@/auth";
import { SubmitButton } from "@/components/submit-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  const { error } = await searchParams;

  return (
    <main className="auth-shell">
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
      <section className="auth-card">
        <span className="eyebrow">Selamat datang</span>
        <h1>Masuk ke dashboard</h1>
        <p>
          Gunakan akun Google yang memiliki atau akan menyimpan Sheet keuangan Anda.
        </p>
        {error && (
          <p className="feedback feedback-error">
            Login gagal atau izin dibatalkan. Silakan coba kembali.
          </p>
        )}
        <form action={loginWithGoogle}>
          <SubmitButton pendingLabel="Mengarahkan ke Google...">
            <span className="google-g">G</span>
            Lanjutkan dengan Google
          </SubmitButton>
        </form>
        <small>
          Aplikasi meminta akses minimum untuk membuat dan membaca Google Sheet yang
          Anda hubungkan.
        </small>
        <p className="auth-legal-links">
          Dengan melanjutkan, Anda menyetujui <Link href="/terms">Ketentuan Layanan</Link>
          {" "}dan <Link href="/privacy">Kebijakan Privasi</Link>.
        </p>
      </section>
    </main>
  );
}
