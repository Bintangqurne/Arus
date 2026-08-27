import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ChartNoAxesCombined,
  CircleGauge,
  PiggyBank,
  Plus,
  ReceiptText,
  Tags,
} from "lucide-react";

import { DashboardEmptyState } from "@/components/dashboard-empty-state";
import { requireUser } from "@/lib/current-user";
import {
  getFinanceAnalytics,
  isGooglePermissionError,
} from "@/lib/google-sheets";
import { getStorageConfig } from "@/lib/secure-store";

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const compactRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  notation: "compact",
  maximumFractionDigits: 1,
});

function flowWidth(value: number, maximum: number) {
  if (value <= 0) return "0%";
  return `${Math.max(7, Math.round((value / maximum) * 100))}%`;
}

function chartHeight(value: number, maximum: number) {
  if (value <= 0) return "0%";
  return `${Math.max(6, Math.round((value / maximum) * 100))}%`;
}

export default async function SummaryPage() {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);

  if (!storage) {
    return (
      <main className="dashboard-content">
        <section className="dashboard-page-intro">
          <div>
            <p>Ringkasan</p>
            <h1>Keuangan pribadi Anda</h1>
            <span>Hubungkan sumber data untuk melihat ringkasan keuangan.</span>
          </div>
        </section>
        <DashboardEmptyState />
      </main>
    );
  }

  let analytics;
  try {
    analytics = await getFinanceAnalytics(user.id);
  } catch (error) {
    const message = isGooglePermissionError(error)
      ? "Akses ke Sheet ditolak. Login ulang dan izinkan akses Google Sheets."
      : "Data Sheet belum bisa dibaca. Periksa koneksi atau coba lagi.";
    return (
      <main className="dashboard-content">
        <p className="feedback feedback-error page-feedback">{message}</p>
      </main>
    );
  }

  const { overview, monthlyCashflow, expenseCategories } = analytics;
  const maximumFlow = Math.max(
    overview.income,
    overview.expense,
    overview.savings,
    1,
  );
  const allocationRate = overview.income
    ? Math.round(((overview.expense + overview.savings) / overview.income) * 100)
    : 0;
  const chartMaximum = Math.max(
    ...monthlyCashflow.flatMap((month) => [
      month.income,
      month.expense,
      month.savings,
    ]),
    1,
  );
  const categoryMaximum = Math.max(
    ...expenseCategories.map((category) => category.amount),
    1,
  );
  const allocationBase = Math.max(
    overview.income,
    overview.expense + overview.savings,
    1,
  );
  const expenseShare = (overview.expense / allocationBase) * 100;
  const savingsShare = (overview.savings / allocationBase) * 100;
  const available = Math.max(
    overview.income - overview.expense - overview.savings,
    0,
  );
  const availableShare = (available / allocationBase) * 100;
  const donutBackground = `conic-gradient(#2563eb 0 ${expenseShare}%, #38bdf8 ${expenseShare}% ${expenseShare + savingsShare}%, #dbeafe ${expenseShare + savingsShare}% ${expenseShare + savingsShare + availableShare}%, #e2e8f0 ${expenseShare + savingsShare + availableShare}% 100%)`;
  const hasMonthlyMovement = monthlyCashflow.some(
    (month) => month.income || month.expense || month.savings,
  );

  return (
    <main className="dashboard-content">
      <section className="dashboard-page-intro">
        <div>
          <p>Ringkasan</p>
          <h1>Keuangan pribadi Anda</h1>
          <span>
            Halo, {user.name.split(" ")[0]}. Lihat posisi, arus kas, dan pola
            pengeluaran Anda dalam satu tampilan.
          </span>
        </div>
        <Link
          className="button button-primary dashboard-add-button"
          href="/dashboard/transaksi/tambah"
        >
          <Plus aria-hidden="true" />
          Tambah transaksi
        </Link>
      </section>

      <section className="dashboard-overview-grid dashboard-route-section">
        <article className="dashboard-cashflow-card">
          <div className="dashboard-card-title">
            <div>
              <span>Saldo bersih</span>
              <h2>{rupiah.format(overview.balance)}</h2>
              <p>Akumulasi seluruh transaksi yang tercatat</p>
            </div>
            <span
              className={`dashboard-status-badge ${overview.balance < 0 ? "danger" : ""}`}
            >
              {overview.balance < 0 ? "Perlu perhatian" : "Arus kas sehat"}
            </span>
          </div>

          <div
            className="dashboard-flow-list"
            aria-label="Perbandingan total arus keuangan"
          >
            <div className="dashboard-flow-item income">
              <span>Pemasukan</span>
              <div><i style={{ width: flowWidth(overview.income, maximumFlow) }} /></div>
              <strong>{rupiah.format(overview.income)}</strong>
            </div>
            <div className="dashboard-flow-item expense">
              <span>Pengeluaran</span>
              <div><i style={{ width: flowWidth(overview.expense, maximumFlow) }} /></div>
              <strong>{rupiah.format(overview.expense)}</strong>
            </div>
            <div className="dashboard-flow-item saving">
              <span>Tabungan</span>
              <div><i style={{ width: flowWidth(overview.savings, maximumFlow) }} /></div>
              <strong>{rupiah.format(overview.savings)}</strong>
            </div>
          </div>

          <footer>
            <span>{allocationRate}% pemasukan telah dialokasikan</span>
            <strong>{overview.transactionCount} transaksi tersimpan</strong>
          </footer>
        </article>

        <div className="dashboard-stat-list">
          <article className="dashboard-stat-card">
            <span className="dashboard-square-icon green"><ArrowUp /></span>
            <div><span>Total pemasukan</span><strong>{rupiah.format(overview.income)}</strong></div>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-square-icon red"><ArrowDown /></span>
            <div><span>Total pengeluaran</span><strong>{rupiah.format(overview.expense)}</strong></div>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-square-icon amber"><PiggyBank /></span>
            <div><span>Total tabungan</span><strong>{rupiah.format(overview.savings)}</strong></div>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-square-icon blue"><ReceiptText /></span>
            <div><span>Jumlah transaksi</span><strong>{overview.transactionCount}</strong></div>
          </article>
        </div>
      </section>

      <section className="finance-charts-grid" aria-label="Analisis keuangan">
        <article className="dashboard-panel finance-chart-panel cashflow-history-panel">
          <header className="dashboard-panel-header chart-panel-header">
            <div>
              <span>Tren bulanan</span>
              <h2>Arus kas 6 bulan terakhir</h2>
            </div>
            <span className="dashboard-square-icon blue">
              <ChartNoAxesCombined aria-hidden="true" />
            </span>
          </header>
          <div className="chart-legend" aria-label="Legenda grafik">
            <span><i className="income" />Pemasukan</span>
            <span><i className="expense" />Pengeluaran</span>
            <span><i className="saving" />Tabungan</span>
          </div>
          <div className="cashflow-column-chart">
            <div className="chart-scale" aria-hidden="true">
              <span>{compactRupiah.format(chartMaximum)}</span>
              <span>{compactRupiah.format(chartMaximum / 2)}</span>
              <span>Rp0</span>
            </div>
            <div className="chart-plot">
              <span className="chart-grid-line top" />
              <span className="chart-grid-line middle" />
              <span className="chart-grid-line bottom" />
              <div className="chart-months">
                {monthlyCashflow.map((month) => (
                  <div className="chart-month" key={month.key}>
                    <div
                      className="chart-month-columns"
                      role="img"
                      aria-label={`${month.label}: pemasukan ${rupiah.format(month.income)}, pengeluaran ${rupiah.format(month.expense)}, tabungan ${rupiah.format(month.savings)}`}
                    >
                      <i
                        className="income"
                        style={{ height: chartHeight(month.income, chartMaximum) }}
                        title={`Pemasukan ${rupiah.format(month.income)}`}
                      />
                      <i
                        className="expense"
                        style={{ height: chartHeight(month.expense, chartMaximum) }}
                        title={`Pengeluaran ${rupiah.format(month.expense)}`}
                      />
                      <i
                        className="saving"
                        style={{ height: chartHeight(month.savings, chartMaximum) }}
                        title={`Tabungan ${rupiah.format(month.savings)}`}
                      />
                    </div>
                    <strong>{month.label}</strong>
                  </div>
                ))}
              </div>
              {!hasMonthlyMovement && (
                <p className="chart-empty-copy">Belum ada transaksi bertanggal pada periode ini.</p>
              )}
            </div>
          </div>
        </article>

        <article className="dashboard-panel finance-chart-panel allocation-panel">
          <header className="dashboard-panel-header chart-panel-header">
            <div>
              <span>Komposisi dana</span>
              <h2>Alokasi pemasukan</h2>
            </div>
            <span className="dashboard-square-icon blue">
              <CircleGauge aria-hidden="true" />
            </span>
          </header>
          <div className="allocation-chart-wrap">
            <div
              className="allocation-donut"
              role="img"
              aria-label={`${allocationRate}% pemasukan telah dialokasikan`}
              style={{ background: donutBackground }}
            >
              <div>
                <strong>{allocationRate}%</strong>
                <span>dialokasikan</span>
              </div>
            </div>
            <div className="allocation-legend">
              <div><span><i className="expense" />Pengeluaran</span><strong>{rupiah.format(overview.expense)}</strong></div>
              <div><span><i className="saving" />Tabungan</span><strong>{rupiah.format(overview.savings)}</strong></div>
              <div><span><i className="available" />Belum dialokasikan</span><strong>{rupiah.format(available)}</strong></div>
            </div>
          </div>
        </article>

        <article className="dashboard-panel finance-chart-panel category-panel">
          <header className="dashboard-panel-header chart-panel-header">
            <div>
              <span>Pola pengeluaran</span>
              <h2>5 kategori terbesar</h2>
            </div>
            <span className="dashboard-square-icon blue">
              <Tags aria-hidden="true" />
            </span>
          </header>
          {expenseCategories.length === 0 ? (
            <div className="compact-chart-empty">
              <p>Belum ada pengeluaran.</p>
              <span>Kategori akan tampil setelah transaksi dicatat.</span>
            </div>
          ) : (
            <div className="category-chart-list">
              {expenseCategories.map((category) => (
                <div className="category-chart-item" key={category.category}>
                  <div>
                    <strong>{category.category}</strong>
                    <span>{category.share}% dari total</span>
                  </div>
                  <div className="category-chart-track">
                    <i style={{ width: flowWidth(category.amount, categoryMaximum) }} />
                  </div>
                  <strong>{rupiah.format(category.amount)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="dashboard-panel dashboard-summary-transactions">
        <header className="dashboard-panel-header">
          <div>
            <span>Aktivitas</span>
            <h2>Transaksi terbaru</h2>
          </div>
          <Link className="dashboard-panel-link" href="/dashboard/transaksi/riwayat">
            Lihat semua
          </Link>
        </header>
        {overview.recentTransactions.length === 0 ? (
          <div className="empty-state">
            <p>Belum ada transaksi.</p>
            <span>Tambahkan transaksi pertama untuk melihat aktivitas.</span>
          </div>
        ) : (
          <div className="dashboard-transaction-table">
            <div className="dashboard-transaction-table-head" aria-hidden="true">
              <span>Transaksi</span><span>Tipe</span><span>Tanggal</span><span>Jumlah</span>
            </div>
            {overview.recentTransactions.slice(0, 5).map((transaction) => (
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
      </section>
    </main>
  );
}
