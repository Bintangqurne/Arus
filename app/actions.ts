"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { signIn, signOut } from "@/auth";
import { requireUser } from "@/lib/current-user";
import {
  appendTransaction,
  createManagedSpreadsheet,
  getGoogleErrorDetails,
  isGooglePermissionError,
  parseSpreadsheetId,
  translateConnectedSheetToIndonesian,
  updateBudgetPlanning,
  validateSpreadsheet,
} from "@/lib/google-sheets";
import {
  getStorageConfig,
  removeStorageConfig,
  saveStorageConfig,
} from "@/lib/secure-store";

export type ActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const ownSheetSchema = z.object({
  spreadsheet: z.string().trim().min(20).max(500),
});

const transactionSchema = z.object({
  date: z.iso.date(),
  type: z.enum(["Pemasukan", "Pengeluaran", "Tabungan"]),
  category: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  note: z.string().trim().max(240),
});

const budgetRows = [
  ...Array.from({ length: 6 }, (_, index) => index + 10),
  ...Array.from({ length: 13 }, (_, index) => index + 20),
  ...Array.from({ length: 5 }, (_, index) => index + 37),
];

const budgetPlanningSchema = z.object({
  year: z.coerce.number().int(),
  month: z.coerce.number().int().min(1).max(12),
  amounts: z
    .array(
      z.object({
        row: z.number().int(),
        amount: z.coerce
          .number()
          .int()
          .nonnegative()
          .max(Number.MAX_SAFE_INTEGER),
      }),
    )
    .length(budgetRows.length),
});

function actionError(error: unknown, fallback: string): ActionState {
  if (isGooglePermissionError(error)) {
    const details = getGoogleErrorDetails(error);
    console.error("Google API request rejected", details);

    if (
      details.reason === "accessNotConfigured" ||
      details.apiStatus === "PERMISSION_DENIED" &&
        /disabled|has not been used/i.test(details.message)
    ) {
      return {
        status: "error",
        message:
          "Google Sheets atau Drive API belum aktif pada project OAuth ini. Aktifkan keduanya lalu coba lagi.",
      };
    }

    if (/insufficient.*scope/i.test(details.message)) {
      return {
        status: "error",
        message:
          "Izin Google Sheets belum lengkap. Keluar, login ulang, lalu setujui semua izin.",
      };
    }

    return {
      status: "error",
      message:
        "Google menolak akses. Pastikan scope Drive/Sheets disetujui lalu login ulang.",
    };
  }

  if (error instanceof Error) {
    const allowedMessages = [
      "URL atau Spreadsheet ID tidak valid.",
      "Struktur Sheet tidak cocok. Pastikan tab dan header mengikuti template aplikasi.",
      "Sesi Google perlu dihubungkan ulang.",
      "Hubungkan Google Sheet terlebih dahulu.",
      "Batas 299 transaksi pada template sudah tercapai.",
      "Batas 2.991 transaksi pada template sudah tercapai.",
      "Kategori tidak cocok dengan tipe transaksi.",
      "Editor anggaran web memerlukan format Perencanaan Anggaran.",
      "Tahun awal pada PENGATURAN tidak valid.",
      "Data anggaran tidak valid.",
      "Terjemahan otomatis hanya tersedia untuk format Perencanaan Anggaran.",
      "Migrasi gagal. File cadangan tetap tersedia di Google Drive.",
    ];

    if (allowedMessages.includes(error.message)) {
      return { status: "error", message: error.message };
    }
  }

  console.error(fallback, error instanceof Error ? error.message : "Unknown error");
  return { status: "error", message: fallback };
}

export async function loginWithGoogle() {
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function logout() {
  await signOut({ redirectTo: "/" });
}

export async function connectManagedSheet(
  _previousState: ActionState,
): Promise<ActionState> {
  void _previousState;
  const user = await requireUser();

  try {
    const current = await getStorageConfig(user.id);
    if (current) {
      return {
        status: "error",
        message: "Putuskan Sheet aktif sebelum membuat koneksi baru.",
      };
    }

    const spreadsheet = await createManagedSpreadsheet(user.id, user.name);
    await saveStorageConfig(user.id, {
      mode: "managed",
      schema: spreadsheet.schema,
      sheetLanguage: spreadsheet.sheetLanguage,
      spreadsheetId: spreadsheet.spreadsheetId,
      spreadsheetTitle: spreadsheet.title,
      connectedAt: new Date().toISOString(),
    });
    revalidatePath("/dashboard");
    return { status: "success", message: "Sheet berhasil dibuat dan dihubungkan." };
  } catch (error) {
    return actionError(error, "Gagal membuat Google Sheet. Silakan coba lagi.");
  }
}

export async function connectOwnSheet(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = ownSheetSchema.safeParse({
    spreadsheet: formData.get("spreadsheet"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Masukkan URL atau Spreadsheet ID yang valid." };
  }

  try {
    const current = await getStorageConfig(user.id);
    if (current) {
      return {
        status: "error",
        message: "Putuskan Sheet aktif sebelum membuat koneksi baru.",
      };
    }

    const spreadsheetId = parseSpreadsheetId(parsed.data.spreadsheet);
    const spreadsheet = await validateSpreadsheet(user.id, spreadsheetId);
    await saveStorageConfig(user.id, {
      mode: "own",
      schema: spreadsheet.schema,
      sheetLanguage: spreadsheet.sheetLanguage,
      spreadsheetId,
      spreadsheetTitle: spreadsheet.title,
      connectedAt: new Date().toISOString(),
    });
    revalidatePath("/dashboard");
    return { status: "success", message: "Sheet Anda berhasil dihubungkan." };
  } catch (error) {
    return actionError(error, "Gagal menghubungkan Google Sheet. Silakan coba lagi.");
  }
}

export async function disconnectSheet() {
  const user = await requireUser();
  await removeStorageConfig(user.id);
  revalidatePath("/dashboard");
}

export async function addTransaction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = transactionSchema.safeParse({
    date: formData.get("date"),
    type: formData.get("type"),
    category: formData.get("category"),
    amount: formData.get("amount"),
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa tanggal, tipe, kategori, dan jumlah transaksi.",
    };
  }

  try {
    await appendTransaction(user.id, parsed.data);
    revalidatePath("/dashboard");
    return { status: "success", message: "Transaksi berhasil ditambahkan." };
  } catch (error) {
    return actionError(error, "Gagal menyimpan transaksi ke Google Sheet.");
  }
}

export async function saveBudgetPlanning(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = budgetPlanningSchema.safeParse({
    year: formData.get("year"),
    month: formData.get("month"),
    amounts: budgetRows.map((row) => ({
      row,
      amount: formData.get(`amount-${row}`) || 0,
    })),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa tahun, bulan, dan nominal anggaran.",
    };
  }

  try {
    await updateBudgetPlanning(user.id, parsed.data);
    revalidatePath("/dashboard");
    return {
      status: "success",
      message: "Anggaran bulanan berhasil disimpan ke Google Sheet.",
    };
  } catch (error) {
    return actionError(error, "Gagal menyimpan anggaran ke Google Sheet.");
  }
}

export async function translateConnectedSheet(
  _previousState: ActionState,
): Promise<ActionState> {
  void _previousState;
  const user = await requireUser();

  try {
    const current = await getStorageConfig(user.id);
    if (!current) {
      return { status: "error", message: "Hubungkan Google Sheet terlebih dahulu." };
    }

    const result = await translateConnectedSheetToIndonesian(user.id);
    await saveStorageConfig(user.id, {
      ...current,
      sheetLanguage: "id",
    });
    revalidatePath("/dashboard");

    return {
      status: "success",
      message: result.translated
        ? "Sheet berhasil diterjemahkan. File cadangan tersedia di Google Drive."
        : "Sheet sudah menggunakan Bahasa Indonesia.",
    };
  } catch (error) {
    return actionError(error, "Gagal menerjemahkan Google Sheet.");
  }
}
