"use client";

import { useActionState } from "react";

import {
  connectManagedSheet,
  connectOwnSheet,
  type ActionState,
} from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

const initialActionState: ActionState = { status: "idle", message: "" };

function Feedback({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;

  return (
    <p className={`feedback ${state.status === "error" ? "feedback-error" : ""}`}>
      {state.message}
    </p>
  );
}

export function StorageSetup() {
  const [managedState, managedAction] = useActionState(
    connectManagedSheet,
    initialActionState,
  );
  const [ownState, ownAction] = useActionState(connectOwnSheet, initialActionState);

  return (
    <section className="setup-section">
      <div className="section-heading">
        <span className="eyebrow">Langkah pertama</span>
        <h2>Pilih tempat penyimpanan</h2>
        <p>Data selalu ditulis langsung ke Google Sheet milik akun Anda.</p>
      </div>

      <div className="setup-grid">
        <article className="setup-card featured-card">
          <span className="card-kicker">Paling mudah</span>
          <h3>Gunakan format aplikasi</h3>
          <p>
            Kami membuat Sheet baru di Google Drive Anda, lengkap dengan tab dan
            kategori awal yang siap digunakan.
          </p>
          <ul>
            <li>Tidak perlu menyiapkan Sheet</li>
            <li>File tetap berada di Drive Anda</li>
            <li>Bisa diedit langsung lewat Google Sheets</li>
          </ul>
          <form action={managedAction}>
            <SubmitButton pendingLabel="Membuat Sheet...">
              Buat Sheet untuk saya
            </SubmitButton>
          </form>
          <Feedback state={managedState} />
        </article>

        <article className="setup-card">
          <span className="card-kicker">Untuk Sheet yang sudah ada</span>
          <h3>Hubungkan Sheet sendiri</h3>
          <p>
            Masukkan URL atau ID Google Sheet. Kami memvalidasi tab dan header
            sebelum menyimpan koneksi.
          </p>
          <form action={ownAction} className="stacked-form">
            <label htmlFor="spreadsheet">URL atau Spreadsheet ID</label>
            <input
              id="spreadsheet"
              name="spreadsheet"
              placeholder="https://docs.google.com/spreadsheets/d/..."
              required
            />
            <SubmitButton pendingLabel="Memvalidasi...">Hubungkan Sheet</SubmitButton>
          </form>
          <Feedback state={ownState} />
        </article>
      </div>
    </section>
  );
}
