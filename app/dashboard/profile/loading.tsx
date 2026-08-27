export default function ProfileLoading() {
  return (
    <main className="dashboard-content profile-page" aria-busy="true">
      <div className="profile-loading-heading" />
      <div className="profile-grid">
        <div className="profile-loading-card large" />
        <div className="profile-side-stack">
          <div className="profile-loading-card" />
          <div className="profile-loading-card small" />
        </div>
      </div>
    </main>
  );
}
