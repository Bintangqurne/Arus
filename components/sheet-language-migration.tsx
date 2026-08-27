"use client";

import { useActionState } from "react";

import { translateConnectedSheet, type ActionState } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

const initialActionState: ActionState = { status: "idle", message: "" };

export function SheetLanguageMigration() {
  const [state, action] = useActionState(
    translateConnectedSheet,
    initialActionState,
  );

  return (
    <section className="language-migration-card">
      <div>
        <strong>Sheet ini masih menggunakan Bahasa Inggris</strong>
        <p>
          Nama tab, kategori, dropdown, dan teks formula akan diterjemahkan. Aplikasi
          membuat satu file cadangan di Google Drive sebelum memulai.
        </p>
        {state.status !== "idle" && (
          <p className={`feedback ${state.status === "error" ? "feedback-error" : ""}`}>
            {state.message}
          </p>
        )}
      </div>
      <form action={action}>
        <SubmitButton pendingLabel="Menerjemahkan...">
          Gunakan Bahasa Indonesia
        </SubmitButton>
      </form>
    </section>
  );
}
