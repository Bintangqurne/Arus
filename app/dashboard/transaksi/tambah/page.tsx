import { CircleHelp, FileSpreadsheet, ShieldCheck, WalletCards } from "lucide-react";

import { DashboardEmptyState } from "@/components/dashboard-empty-state";
import { TransactionForm } from "@/components/transaction-form";
import { requireUser } from "@/lib/current-user";
import { getCategories, isGooglePermissionError } from "@/lib/google-sheets";
import { getStorageConfig } from "@/lib/secure-store";

function getToday() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function AddTransactionPage() {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);

  if (!storage) {
    return (
      <main className="dashboard-content">
        <section className="dashboard-page-intro">
          <div><p>Transaksi</p><h1>Tambah transaksi</h1><span>Catat pemasukan, pengeluaran, atau tabungan baru.</span></div>
        </section>
        <DashboardEmptyState />
      </main>
    );
  }

  let categories;
  try {
    categories = await getCategories(user.id);
  } catch (error) {
    const message = isGooglePermissionError(error)
      ? "Akses ke Sheet ditolak. Login ulang dan izinkan akses Google Sheets."
      : "Kategori belum dapat dibaca dari Google Sheet.";
    return <main className="dashboard-content"><p className="feedback feedback-error page-feedback">{message}</p></main>;
  }

  return (
    <main className="dashboard-content">
      <section className="dashboard-page-intro">
        <div>
          <p>Transaksi</p>
          <h1>Tambah transaksi</h1>
          <span>Isi detail transaksi. Data akan langsung ditulis ke Google Sheet.</span>
        </div>
      </section>

      <section className="transaction-page-grid">
        <article className="dashboard-panel transaction-form-page-card">
          <header className="dashboard-panel-header">
            <div><span>Formulir</span><h2>Detail transaksi</h2></div>
            <span className="dashboard-square-icon green"><WalletCards aria-hidden="true" /></span>
          </header>
          <TransactionForm categories={categories} today={getToday()} />
        </article>

        <aside className="transaction-help-stack">
          <article className="dashboard-panel transaction-info-card">
            <span className="dashboard-square-icon blue"><FileSpreadsheet aria-hidden="true" /></span>
            <h2>Tersimpan otomatis</h2>
            <p>Transaksi baru langsung masuk ke <strong>{storage.spreadsheetTitle}</strong>.</p>
          </article>
          <article className="dashboard-panel transaction-info-card">
            <span className="dashboard-square-icon green"><ShieldCheck aria-hidden="true" /></span>
            <h2>Aman di akun Anda</h2>
            <p>Aplikasi menggunakan izin Google Anda tanpa mengekspos token ke browser.</p>
          </article>
          <article className="dashboard-panel transaction-info-card compact">
            <CircleHelp aria-hidden="true" />
            <p>Pastikan tipe dan kategori sesuai agar ringkasan tetap akurat.</p>
          </article>
        </aside>
      </section>
    </main>
  );
}
