import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";

export function DashboardEmptyState({
  title = "Google Sheet belum terhubung",
  description = "Hubungkan Google Sheet terlebih dahulu untuk menggunakan fitur ini.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <section className="dashboard-route-empty">
      <span className="dashboard-square-icon green">
        <FileSpreadsheet aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      <Link className="button button-primary" href="/dashboard/google-sheet">
        Hubungkan Google Sheet
      </Link>
    </section>
  );
}
