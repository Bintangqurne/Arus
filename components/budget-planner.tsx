"use client";

import { useActionState, useState } from "react";

import { saveBudgetPlanning, type ActionState } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import type { BudgetPlanningData } from "@/lib/google-sheets";

const initialActionState: ActionState = { status: "idle", message: "" };
const monthNames = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const typeSections = [
  { type: "Pemasukan" as const, label: "Pemasukan", className: "positive" },
  { type: "Pengeluaran" as const, label: "Pengeluaran", className: "negative" },
  { type: "Tabungan" as const, label: "Tabungan", className: "saving" },
];
const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function draftKey(year: number, month: number, row: number) {
  return `${year}:${month}:${row}`;
}

export function BudgetPlanner({ data }: { data: BudgetPlanningData }) {
  const [state, action] = useActionState(saveBudgetPlanning, initialActionState);
  const [selectedYear, setSelectedYear] = useState(data.defaultYear);
  const [selectedMonth, setSelectedMonth] = useState(data.defaultMonth);
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const yearIndex = Math.max(0, data.years.indexOf(selectedYear));
  const monthIndex = selectedMonth - 1;

  const getAmount = (row: number, amounts: number[][]) => {
    const key = draftKey(selectedYear, selectedMonth, row);
    return drafts[key] ?? amounts[yearIndex]?.[monthIndex] ?? 0;
  };

  const totals = data.categories.reduce(
    (result, category) => {
      result[category.type] += getAmount(category.row, category.amounts);
      return result;
    },
    { Pemasukan: 0, Pengeluaran: 0, Tabungan: 0 },
  );
  const remaining = totals.Pemasukan - totals.Pengeluaran - totals.Tabungan;

  return (
    <article className="content-card budget-planner-card">
      <div className="budget-planner-heading">
        <div className="section-heading compact-heading">
          <span className="eyebrow">Anggaran berbasis nol</span>
          <h2>Atur anggaran bulanan</h2>
          <p>Alokasikan pemasukan untuk pengeluaran dan tabungan sampai sisanya nol.</p>
        </div>
        <div className="budget-period-fields">
          <label>
            <span>Tahun</span>
            <select
              onChange={(event) => setSelectedYear(Number(event.target.value))}
              value={selectedYear}
            >
              {data.years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select
              onChange={(event) => setSelectedMonth(Number(event.target.value))}
              value={selectedMonth}
            >
              {monthNames.map((month, index) => (
                <option key={month} value={index + 1}>
                  {month}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="budget-summary">
        <div>
          <span>Pemasukan</span>
          <strong className="positive">{rupiah.format(totals.Pemasukan)}</strong>
        </div>
        <div>
          <span>Pengeluaran</span>
          <strong className="negative">{rupiah.format(totals.Pengeluaran)}</strong>
        </div>
        <div>
          <span>Tabungan</span>
          <strong className="saving">{rupiah.format(totals.Tabungan)}</strong>
        </div>
        <div className={remaining === 0 ? "budget-balanced" : ""}>
          <span>Sisa alokasi</span>
          <strong className={remaining < 0 ? "negative" : ""}>
            {rupiah.format(remaining)}
          </strong>
        </div>
      </div>

      <form action={action} className="budget-form">
        <input name="year" type="hidden" value={selectedYear} />
        <input name="month" type="hidden" value={selectedMonth} />

        <div className="budget-sections">
          {typeSections.map((section) => {
            const categories = data.categories.filter(
              (category) => category.type === section.type,
            );

            return (
              <section className="budget-section" key={section.type}>
                <div className="budget-section-title">
                  <h3 className={section.className}>{section.label}</h3>
                  <strong>{rupiah.format(totals[section.type])}</strong>
                </div>
                <div className="budget-category-list">
                  {categories.map((category) => {
                    const amount = getAmount(category.row, category.amounts);
                    return (
                      <label key={category.row}>
                        <span>{category.name}</span>
                        <div className="money-input">
                          <span>Rp</span>
                          <input
                            inputMode="numeric"
                            min="0"
                            name={`amount-${category.row}`}
                            onChange={(event) => {
                              const value = event.target.value;
                              setDrafts((current) => ({
                                ...current,
                                [draftKey(selectedYear, selectedMonth, category.row)]:
                                  value === "" ? 0 : Number(value),
                              }));
                            }}
                            placeholder="0"
                            step="1"
                            type="number"
                            value={amount === 0 ? "" : amount}
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <div className="budget-form-footer">
          <div>
            <strong>
              {remaining === 0
                ? "Semua pemasukan sudah dialokasikan."
                : remaining > 0
                  ? `${rupiah.format(remaining)} belum dialokasikan.`
                  : `Anggaran melebihi pemasukan sebesar ${rupiah.format(Math.abs(remaining))}.`}
            </strong>
            <span>
              Perubahan disimpan ke {monthNames[monthIndex]} {selectedYear}.
            </span>
          </div>
          <SubmitButton pendingLabel="Menyimpan anggaran...">
            Simpan anggaran
          </SubmitButton>
        </div>
        {state.status !== "idle" && (
          <p className={`feedback ${state.status === "error" ? "feedback-error" : ""}`}>
            {state.message}
          </p>
        )}
      </form>
    </article>
  );
}
