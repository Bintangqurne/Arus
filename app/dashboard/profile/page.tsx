import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { requireUser } from "@/lib/current-user";
import { storageLabel } from "@/lib/google-sheets";
import { getStorageConfig } from "@/lib/secure-store";

export const metadata: Metadata = {
  title: "Profil",
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";
}

function formatConnectionDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tidak diketahui";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default async function ProfilePage() {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);
  const initials = getInitials(user.name);

  return (
    <main className="dashboard-content profile-page">
      <section className="dashboard-page-intro">
        <div>
          <p>Akun</p>
          <h1>Profil Anda</h1>
          <span>Kelola identitas akun dan lihat koneksi penyimpanan aplikasi.</span>
        </div>
        <a
          className="button button-secondary profile-google-button"
          href="https://myaccount.google.com/"
          rel="noreferrer"
          target="_blank"
        >
          Kelola akun Google
          <ExternalLink aria-hidden="true" />
        </a>
      </section>

      <section className="profile-grid">
        <article className="profile-card profile-identity-card">
          <div className="profile-hero">
            <span className="profile-large-avatar">{initials}</span>
            <div>
              <span className="profile-provider-badge">
                <ShieldCheck aria-hidden="true" />
                Terverifikasi Google
              </span>
              <h2>{user.name}</h2>
              <p>{user.email || "Email tidak tersedia"}</p>
            </div>
          </div>
          <div className="profile-detail-list">
            <div>
              <span className="dashboard-square-icon neutral">
                <UserRound aria-hidden="true" />
              </span>
              <span>
                <small>Nama lengkap</small>
                <strong>{user.name}</strong>
              </span>
            </div>
            <div>
              <span className="dashboard-square-icon neutral">
                <Mail aria-hidden="true" />
              </span>
              <span>
                <small>Alamat email</small>
                <strong>{user.email || "Tidak tersedia"}</strong>
              </span>
            </div>
            <div>
              <span className="dashboard-square-icon neutral">
                <KeyRound aria-hidden="true" />
              </span>
              <span>
                <small>Metode masuk</small>
                <strong>Google OAuth</strong>
              </span>
            </div>
          </div>
          <p className="profile-managed-note">
            Nama, email, dan foto profil mengikuti akun Google Anda. Perubahan dapat
            dilakukan melalui pengaturan akun Google.
          </p>
        </article>

        <div className="profile-side-stack">
          <article className="profile-card profile-storage-card">
            <header>
              <span className="dashboard-square-icon green">
                <FileSpreadsheet aria-hidden="true" />
              </span>
              <div>
                <span>Penyimpanan data</span>
                <h2>Google Sheet</h2>
              </div>
            </header>
            {storage ? (
              <>
                <div className="profile-storage-status">
                  <i />
                  Terhubung
                </div>
                <dl>
                  <div>
                    <dt>Spreadsheet</dt>
                    <dd>{storage.spreadsheetTitle}</dd>
                  </div>
                  <div>
                    <dt>Jenis koneksi</dt>
                    <dd>{storageLabel(storage.mode)}</dd>
                  </div>
                  <div>
                    <dt>Terhubung sejak</dt>
                    <dd>{formatConnectionDate(storage.connectedAt)}</dd>
                  </div>
                </dl>
                <a
                  className="button button-secondary profile-sheet-button"
                  href={`https://docs.google.com/spreadsheets/d/${storage.spreadsheetId}/edit`}
                  rel="noreferrer"
                  target="_blank"
                >
                  Buka Google Sheet
                  <ExternalLink aria-hidden="true" />
                </a>
              </>
            ) : (
              <div className="profile-empty-storage">
                <p>Belum ada Google Sheet yang terhubung.</p>
                <Link className="text-link" href="/dashboard/google-sheet">
                  Hubungkan sekarang
                </Link>
              </div>
            )}
          </article>

          <article className="profile-card profile-security-card">
            <header>
              <span className="dashboard-square-icon blue">
                <LockKeyhole aria-hidden="true" />
              </span>
              <div>
                <span>Keamanan</span>
                <h2>Kredensial terlindungi</h2>
              </div>
            </header>
            <p>
              Token Google disimpan terenkripsi di server dan tidak pernah dikirim ke
              JavaScript browser.
            </p>
            <div className="profile-security-row">
              <CalendarClock aria-hidden="true" />
              Sesi menggunakan autentikasi akun Google.
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
