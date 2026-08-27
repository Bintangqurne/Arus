"use client";

import { useActionState, useRef, useState } from "react";

import { addTransaction, type ActionState } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import type { CategoryOption } from "@/lib/google-sheets";

const initialActionState: ActionState = { status: "idle", message: "" };

export function TransactionForm({
  today,
  categories,
}: {
  today: string;
  categories: CategoryOption[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<"Pemasukan" | "Pengeluaran" | "Tabungan">(
    "Pengeluaran",
  );
  const defaultExpenseCategory =
    categories.find((option) => option.type === "Pengeluaran")?.name ?? "";
  const [category, setCategory] = useState(() => defaultExpenseCategory);
  const availableCategories = categories.filter((option) => option.type === type);
  const selectedCategory = availableCategories.some(
    (option) => option.name === category,
  )
    ? category
    : availableCategories[0]?.name ?? "";
  const [state, action] = useActionState(
    async (previousState: ActionState, formData: FormData) => {
      const nextState = await addTransaction(previousState, formData);

      if (nextState.status === "success") {
        formRef.current?.reset();
        setType("Pengeluaran");
        setCategory(defaultExpenseCategory);
      }

      return nextState;
    },
    initialActionState,
  );

  return (
    <form action={action} className="transaction-form" ref={formRef}>
      <div className="field-grid">
        <label>
          <span>Tanggal</span>
          <input defaultValue={today} name="date" required type="date" />
        </label>
        <label>
          <span>Tipe</span>
          <select
            name="type"
            onChange={(event) => {
              const nextType = event.target.value as
                | "Pemasukan"
                | "Pengeluaran"
                | "Tabungan";
              setType(nextType);
              setCategory(
                categories.find((option) => option.type === nextType)?.name ?? "",
              );
            }}
            value={type}
          >
            <option>Pengeluaran</option>
            <option>Pemasukan</option>
            <option>Tabungan</option>
          </select>
        </label>
        <label>
          <span>Kategori</span>
          <select
            name="category"
            onChange={(event) => setCategory(event.target.value)}
            required
            value={selectedCategory}
          >
            {availableCategories.map((option) => (
                <option key={`${type}-${option.name}`} value={option.name}>
                  {option.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>Jumlah</span>
          <input min="1" name="amount" placeholder="50000" required type="number" />
        </label>
      </div>
      <label>
        <span>Catatan</span>
        <input maxLength={240} name="note" placeholder="Opsional" />
      </label>
      <div className="form-footer">
        <SubmitButton pendingLabel="Menyimpan...">Tambah transaksi</SubmitButton>
        {state.status !== "idle" && (
          <p className={`feedback ${state.status === "error" ? "feedback-error" : ""}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
