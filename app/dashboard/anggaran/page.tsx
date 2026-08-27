import { DashboardEmptyState } from "@/components/dashboard-empty-state";
import { BudgetPlanner } from "@/components/budget-planner";
import { requireUser } from "@/lib/current-user";
import { getBudgetPlanning, isGooglePermissionError } from "@/lib/google-sheets";
import { getStorageConfig } from "@/lib/secure-store";

export default async function BudgetPage() {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);

  if (!storage) {
    return (
      <main className="dashboard-content">
        <section className="dashboard-page-intro">
          <div><p>Perencanaan</p><h1>Anggaran bulanan</h1><span>Atur alokasi pemasukan untuk kebutuhan dan tabungan.</span></div>
        </section>
        <DashboardEmptyState />
      </main>
    );
  }

  let budgetPlanning;
  try {
    budgetPlanning = await getBudgetPlanning(user.id);
  } catch (error) {
    const message = isGooglePermissionError(error)
      ? "Akses ke Sheet ditolak. Login ulang dan izinkan akses Google Sheets."
      : "Data anggaran belum dapat dibaca dari Google Sheet.";
    return <main className="dashboard-content"><p className="feedback feedback-error page-feedback">{message}</p></main>;
  }

  return (
    <main className="dashboard-content">
      <section className="dashboard-page-intro">
        <div>
          <p>Perencanaan</p>
          <h1>Anggaran bulanan</h1>
          <span>Alokasikan pemasukan sampai tidak ada dana yang belum direncanakan.</span>
        </div>
      </section>
      {budgetPlanning ? (
        <section className="dashboard-budget-section standalone">
          <BudgetPlanner data={budgetPlanning} />
        </section>
      ) : (
        <section className="dashboard-route-empty">
          <h2>Format Sheet belum mendukung anggaran</h2>
          <p>Gunakan format aplikasi agar perencanaan anggaran dapat dikelola dari web.</p>
        </section>
      )}
    </main>
  );
}
