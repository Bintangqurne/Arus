import Link from "next/link";
import { Plus } from "lucide-react";

import { DashboardEmptyState } from "@/components/dashboard-empty-state";
import { requireUser } from "@/lib/current-user";
import { getTransactions, isGooglePermissionError } from "@/lib/google-sheets";
import { getStorageConfig } from "@/lib/secure-store";

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export default async function TransactionHistoryPage() {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);

  if (!storage) {
    return (
      <main className="dashboard-content">
        <section className="dashboard-page-intro">
          <div><p>Transaksi</p><h1>Riwayat transaksi</h1><span>Seluruh transaksi dari Google Sheet akan tampil di sini.</span></div>
        </section>
        <DashboardEmptyState />
      </main>
    );
  }

  let transactions;
  try {
    transactions = (await getTransactions(user.id)).reverse();
  } catch (error) {
    const message = isGooglePermissionError(error)
      ? "Akses ke Sheet ditolak. Login ulang dan izinkan akses Google Sheets."
      : "Riwayat transaksi belum dapat dibaca dari Google Sheet.";
    return <main className="dashboard-content"><p className="feedback feedback-error page-feedback">{message}</p></main>;
  }

  return (
    <main className="dashboard-content">
      <section className="dashboard-page-intro">
        <div>
          <p>Transaksi</p>
          <h1>Riwayat transaksi</h1>
          <span>Menampilkan seluruh transaksi dari yang terbaru.</span>
        </div>
        <Link className="button button-primary dashboard-add-button" href="/dashboard/transaksi/tambah">
          <Plus aria-hidden="true" />
          Tambah transaksi
        </Link>
      </section>

      <article className="dashboard-panel transaction-history-card">
        <header className="dashboard-panel-header">
          <div><span>Daftar transaksi</span><h2>Semua aktivitas</h2></div>
          <span className="dashboard-count-badge">{transactions.length}</span>
        </header>
        {transactions.length === 0 ? (
          <div className="empty-state"><p>Belum ada transaksi.</p><span>Tambahkan transaksi pertama untuk memulai.</span></div>
        ) : (
          <div className="dashboard-transaction-table">
            <div className="dashboard-transaction-table-head" aria-hidden="true">
              <span>Transaksi</span><span>Tipe</span><span>Tanggal</span><span>Jumlah</span>
            </div>
            {transactions.map((transaction) => (
              <div className="dashboard-transaction-table-row" key={transaction.id}>
                <div><strong>{transaction.category}</strong><span>{transaction.note || "Tanpa catatan"}</span></div>
                <span className={`dashboard-type-badge ${transaction.type.toLowerCase()}`}>{transaction.type}</span>
                <time>{transaction.date}</time>
                <strong className={transaction.type === "Pemasukan" ? "positive" : transaction.type === "Tabungan" ? "saving" : "negative"}>
                  {transaction.type === "Pemasukan" ? "+" : "−"}{rupiah.format(transaction.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </article>
    </main>
  );
}
