import { CalendarClock, ExternalLink, FileSpreadsheet, Unplug } from "lucide-react";

import { disconnectSheet } from "@/app/actions";
import { SheetLanguageMigration } from "@/components/sheet-language-migration";
import { StorageSetup } from "@/components/storage-setup";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/current-user";
import { getBudgetPlanning, storageLabel } from "@/lib/google-sheets";
import { getStorageConfig } from "@/lib/secure-store";

function formatConnectionDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tidak diketahui";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default async function GoogleSheetPage() {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);

  if (!storage) {
    return (
      <main className="dashboard-content google-sheet-page">
        <section className="dashboard-page-intro">
          <div>
            <p>Penyimpanan</p>
            <h1>Hubungkan Google Sheet</h1>
            <span>Pilih format aplikasi atau gunakan spreadsheet milik Anda sendiri.</span>
          </div>
        </section>
        <StorageSetup />
      </main>
    );
  }

  let sheetLanguage = storage.sheetLanguage;
  if (storage.schema === "personal-budgeting") {
    try {
      sheetLanguage = (await getBudgetPlanning(user.id))?.sheetLanguage;
    } catch {
      // Informasi koneksi tetap dapat ditampilkan ketika isi Sheet tidak terbaca.
    }
  }

  return (
    <main className="dashboard-content google-sheet-page">
      <section className="dashboard-page-intro">
        <div>
          <p>Penyimpanan</p>
          <h1>Google Sheet</h1>
          <span>Kelola spreadsheet yang menjadi sumber data aplikasi.</span>
        </div>
        <a
          className="button button-primary dashboard-add-button"
          href={`https://docs.google.com/spreadsheets/d/${storage.spreadsheetId}/edit`}
          rel="noreferrer"
          target="_blank"
        >
          Buka Google Sheet
          <ExternalLink aria-hidden="true" />
        </a>
      </section>

      {sheetLanguage === "en" && <SheetLanguageMigration />}

      <section className="sheet-management-grid">
        <article className="profile-card sheet-main-card">
          <header>
            <span className="dashboard-square-icon green"><FileSpreadsheet aria-hidden="true" /></span>
            <div><span>Spreadsheet aktif</span><h2>{storage.spreadsheetTitle}</h2></div>
          </header>
          <div className="sheet-connected-banner"><i />Terhubung dan siap digunakan</div>
          <dl>
            <div><dt>Jenis koneksi</dt><dd>{storageLabel(storage.mode)}</dd></div>
            <div><dt>Format data</dt><dd>{storage.schema === "personal-budgeting" ? "Perencanaan Anggaran" : "Tabel sederhana"}</dd></div>
            <div><dt>Bahasa Sheet</dt><dd>{sheetLanguage === "en" ? "Bahasa Inggris" : "Bahasa Indonesia"}</dd></div>
            <div><dt>Terhubung sejak</dt><dd>{formatConnectionDate(storage.connectedAt)}</dd></div>
          </dl>
        </article>

        <article className="profile-card sheet-danger-card">
          <span className="dashboard-square-icon red"><Unplug aria-hidden="true" /></span>
          <h2>Putuskan koneksi</h2>
          <p>Data di Google Sheet tidak akan dihapus. Aplikasi hanya melupakan koneksi ini.</p>
          <form action={disconnectSheet}>
            <SubmitButton className="button button-danger-ghost" pendingLabel="Memutuskan...">
              Putuskan Google Sheet
            </SubmitButton>
          </form>
          <div className="sheet-connection-note"><CalendarClock aria-hidden="true" />Anda dapat menghubungkannya kembali kapan saja.</div>
        </article>
      </section>
    </main>
  );
}
