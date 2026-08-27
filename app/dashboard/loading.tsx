export default function DashboardLoading() {
  return (
    <main className="dashboard-content dashboard-loading" aria-busy="true">
      <div className="dashboard-loading-heading" />
      <div className="dashboard-loading-grid">
        <div className="dashboard-loading-card large" />
        <div className="dashboard-loading-stack">
          <div className="dashboard-loading-card" />
          <div className="dashboard-loading-card" />
          <div className="dashboard-loading-card" />
        </div>
      </div>
    </main>
  );
}
