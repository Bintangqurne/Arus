import "server-only";

import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import path from "node:path";
import { google, sheets_v4 } from "googleapis";

import {
  getGoogleTokens,
  getStorageConfig,
  saveGoogleTokens,
  type SheetLanguage,
  type StorageMode,
} from "@/lib/secure-store";

const expectedHeaders = {
  Transaksi: ["ID", "Tanggal", "Tipe", "Kategori", "Jumlah (Rp)", "Catatan"],
  Kategori: ["ID", "Nama Kategori", "Tipe"],
  "Anggaran Bulanan": [
    "ID",
    "Bulan (yyyy-mm)",
    "Kategori",
    "Target Anggaran (Rp)",
  ],
} as const;

type TransactionType = "Pemasukan" | "Pengeluaran" | "Tabungan";
export type SheetSchema = "flat" | "personal-budgeting";

const personalBudgetingSheetTitles = [
  "PENGATURAN",
  "Perencanaan Anggaran",
  "Catatan Transaksi",
  "Dasbor",
  "Perhitungan",
  "Daftar Bantuan",
] as const;

const personalBudgetingEnglishSheetTitles = [
  "SETUP",
  "Budget Planning",
  "Budget Tracking",
  "Dashboard",
  "Calculation",
  "HelperLists",
] as const;

const personalBudgetingNames = {
  id: {
    setup: "PENGATURAN",
    planning: "Perencanaan Anggaran",
    tracking: "Catatan Transaksi",
  },
  en: {
    setup: "SETUP",
    planning: "Budget Planning",
    tracking: "Budget Tracking",
  },
} as const;

const personalBudgetingSheetTitleMap = {
  SETUP: "PENGATURAN",
  "Budget Planning": "Perencanaan Anggaran",
  "Budget Tracking": "Catatan Transaksi",
  Dashboard: "Dasbor",
  Calculation: "Perhitungan",
  HelperLists: "Daftar Bantuan",
} as const;

const personalBudgetingTransactionHeader = [
  "Tanggal",
  "",
  "Tipe",
  "",
  "Kategori",
  "Catatan",
  "Jumlah",
  "Saldo",
] as const;

const personalBudgetingEnglishTransactionHeader = [
  "Date",
  "",
  "Type",
  "",
  "Category",
  "Description",
  "Amount",
  "Balance",
] as const;

const personalBudgetingTemplatePath = path.join(
  process.cwd(),
  "templates",
  "personal-budgeting-template.xlsx",
);

const personalBudgetingYearStartColumns = [5, 19, 33, 47, 61] as const;
const budgetCategoryRows = [
  ...Array.from({ length: 6 }, (_, index) => ({
    row: index + 10,
    type: "Pemasukan" as const,
  })),
  ...Array.from({ length: 13 }, (_, index) => ({
    row: index + 20,
    type: "Pengeluaran" as const,
  })),
  ...Array.from({ length: 5 }, (_, index) => ({
    row: index + 37,
    type: "Tabungan" as const,
  })),
];

const defaultCategories = [
  [1, "Pekerjaan Full-time", "Pemasukan"],
  [2, "Pendapatan Sampingan", "Pemasukan"],
  [3, "Pendapatan Bisnis", "Pemasukan"],
  [4, "Pendapatan Investasi", "Pemasukan"],
  [5, "Pendapatan Insidental", "Pemasukan"],
  [6, "Pendapatan Lainnya", "Pemasukan"],
  [7, "Tempat Tinggal", "Pengeluaran"],
  [8, "Makanan & Belanja Bulanan", "Pengeluaran"],
  [9, "Utilitas", "Pengeluaran"],
  [10, "Perawatan Pribadi", "Pengeluaran"],
  [11, "Asuransi", "Pengeluaran"],
  [12, "Transportasi", "Pengeluaran"],
  [13, "Belanja Umum", "Pengeluaran"],
  [14, "Kesehatan/Pengobatan", "Pengeluaran"],
  [15, "Bayar Pinjaman/Cicilan", "Pengeluaran"],
  [16, "Hiburan", "Pengeluaran"],
  [17, "Liburan/Jalan-jalan", "Pengeluaran"],
  [18, "Hadiah/Donasi", "Pengeluaran"],
  [19, "Pengeluaran Lainnya", "Pengeluaran"],
  [20, "Tabungan Umum", "Tabungan"],
  [21, "Investasi", "Tabungan"],
  [22, "Dana Darurat", "Tabungan"],
  [23, "Dana Cadangan", "Tabungan"],
  [24, "Investasi Bisnis", "Tabungan"],
] satisfies Array<[number, string, TransactionType]>;

const incomeCategories = defaultCategories
  .filter((category) => category[2] === "Pemasukan")
  .map((category) => category[1]);
const expenseCategories = defaultCategories
  .filter((category) => category[2] === "Pengeluaran")
  .map((category) => category[1]);

export type FinanceTransaction = {
  id: string;
  date: string;
  type: TransactionType;
  category: string;
  amount: number;
  note: string;
};

export type FinanceOverview = {
  balance: number;
  income: number;
  expense: number;
  savings: number;
  transactionCount: number;
  recentTransactions: FinanceTransaction[];
};

export type FinanceMonthSummary = {
  key: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
  net: number;
};

export type FinanceCategorySummary = {
  category: string;
  amount: number;
  share: number;
};

export type FinanceAnalytics = {
  overview: FinanceOverview;
  monthlyCashflow: FinanceMonthSummary[];
  expenseCategories: FinanceCategorySummary[];
};

export type CategoryOption = {
  name: string;
  type: TransactionType;
};

export type BudgetPlanningData = {
  sheetLanguage: SheetLanguage;
  years: number[];
  defaultYear: number;
  defaultMonth: number;
  categories: Array<
    CategoryOption & {
      row: number;
      amounts: number[][];
    }
  >;
};

function requireOAuthEnvironment() {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth belum dikonfigurasi di server.");
  }

  return { clientId, clientSecret };
}

async function getOAuthClient(userId: string) {
  const { clientId, clientSecret } = requireOAuthEnvironment();
  const tokens = await getGoogleTokens(userId);

  if (!tokens?.refreshToken && !tokens?.accessToken) {
    throw new Error("Sesi Google perlu dihubungkan ulang.");
  }

  const client = new google.auth.OAuth2(clientId, clientSecret);
  client.setCredentials({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    expiry_date: tokens.expiresAt ? tokens.expiresAt * 1000 : undefined,
    scope: tokens.scope,
    // Auth.js currently returns `bearer` in lowercase. The Google Sheets
    // endpoint expects the canonical OAuth authorization scheme.
    token_type: "Bearer",
  });

  await client.getAccessToken();

  const refreshed = client.credentials;
  await saveGoogleTokens(userId, {
    accessToken: refreshed.access_token ?? undefined,
    refreshToken: refreshed.refresh_token ?? undefined,
    expiresAt: refreshed.expiry_date
      ? Math.floor(refreshed.expiry_date / 1000)
      : undefined,
    scope: refreshed.scope ?? undefined,
    tokenType: "Bearer",
  });

  return client;
}

function normalizeHeader(value: unknown) {
  return String(value ?? "").trim();
}

function headersMatch(actual: unknown[], expected: readonly string[]) {
  return expected.every(
    (header, index) => normalizeHeader(actual[index]) === header,
  );
}

export function parseSpreadsheetId(input: string) {
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)?.[1];
  const spreadsheetId = fromUrl ?? trimmed;

  if (!/^[a-zA-Z0-9_-]{20,}$/.test(spreadsheetId)) {
    throw new Error("URL atau Spreadsheet ID tidak valid.");
  }

  return spreadsheetId;
}

async function getSheetsClient(userId: string) {
  const auth = await getOAuthClient(userId);
  return google.sheets({ version: "v4", auth });
}

async function detectSpreadsheetSchema(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
): Promise<SheetSchema> {
  const metadata = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties.title",
  });
  const titles = new Set(
    (metadata.data.sheets ?? []).map((sheet) => sheet.properties?.title),
  );

  if (
    personalBudgetingSheetTitles.every((title) => titles.has(title)) ||
    personalBudgetingEnglishSheetTitles.every((title) => titles.has(title))
  ) {
    return "personal-budgeting";
  }

  if (
    ["Transaksi", "Kategori", "Anggaran Bulanan", "Dashboard"].every(
      (title) => titles.has(title),
    )
  ) {
    return "flat";
  }

  throw new Error(
    "Struktur Sheet tidak cocok. Pastikan tab dan header mengikuti template aplikasi.",
  );
}

async function getStorageSchema(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
  configuredSchema?: SheetSchema,
) {
  return configuredSchema ?? detectSpreadsheetSchema(sheets, spreadsheetId);
}

async function getPersonalBudgetingLanguage(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
  configuredLanguage?: SheetLanguage,
): Promise<SheetLanguage> {
  if (configuredLanguage) return configuredLanguage;

  const metadata = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties.title",
  });
  const titles = new Set(
    (metadata.data.sheets ?? []).map((sheet) => sheet.properties?.title),
  );

  if (personalBudgetingSheetTitles.every((title) => titles.has(title))) {
    return "id";
  }
  if (personalBudgetingEnglishSheetTitles.every((title) => titles.has(title))) {
    return "en";
  }

  throw new Error(
    "Struktur Sheet tidak cocok. Pastikan tab dan header mengikuti template aplikasi.",
  );
}

async function getPersonalBudgetingNames(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
  configuredLanguage?: SheetLanguage,
) {
  const language = await getPersonalBudgetingLanguage(
    sheets,
    spreadsheetId,
    configuredLanguage,
  );
  return { language, ...personalBudgetingNames[language] };
}

export async function validateSpreadsheet(userId: string, spreadsheetId: string) {
  const sheets = await getSheetsClient(userId);
  const metadata = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "properties.title,sheets.properties.title",
  });
  const sheetTitles = new Set(
    (metadata.data.sheets ?? []).map((sheet) => sheet.properties?.title),
  );
  let schema: SheetSchema;
  let sheetLanguage: SheetLanguage | undefined;
  let valid = false;

  if (personalBudgetingSheetTitles.every((title) => sheetTitles.has(title))) {
    schema = "personal-budgeting";
    sheetLanguage = "id";
    const headers = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: ["'Catatan Transaksi'!C9:J9", "PENGATURAN!D11:F11"],
    });
    const valueRanges = headers.data.valueRanges ?? [];
    valid =
      headersMatch(
        valueRanges[0]?.values?.[0] ?? [],
        personalBudgetingTransactionHeader,
      ) &&
      headersMatch(valueRanges[1]?.values?.[0] ?? [], [
        "Pemasukan",
        "Pengeluaran",
        "Tabungan",
      ]);
  } else if (
    personalBudgetingEnglishSheetTitles.every((title) => sheetTitles.has(title))
  ) {
    schema = "personal-budgeting";
    sheetLanguage = "en";
    const headers = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: ["'Budget Tracking'!C9:J9", "SETUP!D11:F11"],
    });
    const valueRanges = headers.data.valueRanges ?? [];
    valid =
      headersMatch(
        valueRanges[0]?.values?.[0] ?? [],
        personalBudgetingEnglishTransactionHeader,
      ) &&
      headersMatch(valueRanges[1]?.values?.[0] ?? [], [
        "Income",
        "Expenses",
        "Savings",
      ]);
  } else {
    schema = "flat";
    const requiredTitles = [
      "Transaksi",
      "Kategori",
      "Anggaran Bulanan",
      "Dashboard",
    ];
    const headers = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: ["Transaksi!A1:F1", "Kategori!A1:C1", "'Anggaran Bulanan'!A1:D1"],
    });
    const valueRanges = headers.data.valueRanges ?? [];
    valid =
      requiredTitles.every((title) => sheetTitles.has(title)) &&
      headersMatch(valueRanges[0]?.values?.[0] ?? [], expectedHeaders.Transaksi) &&
      headersMatch(valueRanges[1]?.values?.[0] ?? [], expectedHeaders.Kategori) &&
      headersMatch(
        valueRanges[2]?.values?.[0] ?? [],
        expectedHeaders["Anggaran Bulanan"],
      );
  }

  if (!valid) {
    throw new Error(
      "Struktur Sheet tidak cocok. Pastikan tab dan header mengikuti template aplikasi.",
    );
  }

  return {
    spreadsheetId,
    title: metadata.data.properties?.title ?? "Google Sheet",
    schema,
    sheetLanguage,
  };
}

const personalBudgetingTextTranslations = [
  ["Budget Usage Progress", "Kemajuan Penggunaan Anggaran"],
  ["Total Expenses + Savings", "Total Pengeluaran + Tabungan"],
  ["Current Month", "Bulan Berjalan"],
  ["Current Year", "Tahun Berjalan"],
  ["Total Year", "Total Tahun"],
  ["Savings Rate", "Tingkat Tabungan"],
  ["Budget Left", "Sisa Anggaran"],
  ["Period in Focus", "Periode Dipilih"],
  ["Period not in Focus", "Periode Lain"],
  ["Business Investment", "Investasi Bisnis"],
  ["Vacation/Travelling", "Liburan/Jalan-jalan"],
  ["Food & Groceries", "Makanan & Belanja Bulanan"],
  ["Investment Income", "Pendapatan Investasi"],
  ["Business Income", "Pendapatan Bisnis"],
  ["One-time Income", "Pendapatan Insidental"],
  ["Other Income", "Pendapatan Lainnya"],
  ["Side Hustles", "Pendapatan Sampingan"],
  ["General Savings", "Tabungan Umum"],
  ["Emergency Fund", "Dana Darurat"],
  ["Sinking Fund", "Dana Cadangan"],
  ["Personal Care", "Perawatan Pribadi"],
  ["Debt Payments", "Bayar Pinjaman/Cicilan"],
  ["Health/Medical", "Kesehatan/Pengobatan"],
  ["Gifts/Donations", "Hadiah/Donasi"],
  ["Other Expenses", "Pengeluaran Lainnya"],
  ["Employment", "Pekerjaan Full-time"],
  ["Transportation", "Transportasi"],
  ["Entertainment", "Hiburan"],
  ["Investments", "Investasi"],
  ["Insurances", "Asuransi"],
  ["Utilities", "Utilitas"],
  ["Shopping", "Belanja Umum"],
  ["Housing", "Tempat Tinggal"],
  ["Breakdown", "Rincian"],
  ["Summary", "Ringkasan"],
  ["Remaining", "Sisa"],
  ["Tracked", "Realisasi"],
  ["Expenses", "Pengeluaran"],
  ["Savings", "Tabungan"],
  ["Income", "Pemasukan"],
  ["Category", "Kategori"],
  ["Amount", "Jumlah"],
  ["Balance", "Saldo"],
  ["Description", "Catatan"],
  ["Tracking", "Pencatatan"],
  ["Selected", "Dipilih"],
  ["Period", "Periode"],
  ["Month", "Bulan"],
  ["Charts", "Grafik"],
  ["Today", "Hari Ini"],
  ["Excess", "Kelebihan"],
  ["Others", "Lainnya"],
  ["Budget", "Anggaran"],
  ["Type", "Tipe"],
  ["Year", "Tahun"],
] as const;

function localizeSerializedValue(value: string) {
  return [
    ...Object.entries(personalBudgetingSheetTitleMap),
    ...personalBudgetingTextTranslations,
  ].reduce(
    (result, [source, replacement]) =>
      result.split(source).join(replacement),
    value,
  );
}

function localizeConditionalFormatRule(
  rule: sheets_v4.Schema$ConditionalFormatRule,
) {
  const booleanRule = rule.booleanRule;
  const condition = booleanRule?.condition;
  if (!booleanRule || !condition?.values) return null;

  let changed = false;
  const values = condition.values.map((value) => {
    const original = value.userEnteredValue;
    const localized = original
      ? localizeSerializedValue(original)
      : original;

    if (localized !== original) changed = true;
    return { ...value, userEnteredValue: localized };
  });

  if (!changed) return null;

  // Respons Sheets dapat memuat fontFamily, fontSize, underline, alignment,
  // dan atribut lain yang sah untuk sel biasa, tetapi ditolak ketika dikirim
  // kembali sebagai format bersyarat. Pertahankan hanya atribut yang didukung.
  const sourceFormat = booleanRule.format;
  const sourceTextFormat = sourceFormat?.textFormat;
  const textFormat: sheets_v4.Schema$TextFormat = {};

  if (sourceTextFormat?.bold != null) textFormat.bold = sourceTextFormat.bold;
  if (sourceTextFormat?.italic != null) textFormat.italic = sourceTextFormat.italic;
  if (sourceTextFormat?.strikethrough != null) {
    textFormat.strikethrough = sourceTextFormat.strikethrough;
  }
  if (sourceTextFormat?.foregroundColor) {
    textFormat.foregroundColor = sourceTextFormat.foregroundColor;
  }
  if (sourceTextFormat?.foregroundColorStyle) {
    textFormat.foregroundColorStyle = sourceTextFormat.foregroundColorStyle;
  }

  const format: sheets_v4.Schema$CellFormat = {};
  if (sourceFormat?.backgroundColor) {
    format.backgroundColor = sourceFormat.backgroundColor;
  }
  if (sourceFormat?.backgroundColorStyle) {
    format.backgroundColorStyle = sourceFormat.backgroundColorStyle;
  }
  if (Object.keys(textFormat).length > 0) format.textFormat = textFormat;

  return {
    ranges: rule.ranges,
    booleanRule: {
      condition: { ...condition, values },
      ...(Object.keys(format).length > 0 ? { format } : {}),
    },
  } satisfies sheets_v4.Schema$ConditionalFormatRule;
}

async function localizePersonalBudgetingSpreadsheet(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
  clearTemplateGuidance = true,
) {
  const metadata = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets(properties(sheetId,title),conditionalFormats)",
  });
  const sheetByTitle = new Map(
    (metadata.data.sheets ?? []).map((sheet) => [sheet.properties?.title, sheet]),
  );
  const trackingSheet =
    sheetByTitle.get("Budget Tracking") ?? sheetByTitle.get("Catatan Transaksi");
  const trackingSheetId = trackingSheet?.properties?.sheetId;

  if (trackingSheetId === undefined || trackingSheetId === null) {
    throw new Error("Tab Catatan Transaksi tidak ditemukan pada template.");
  }

  const getSheetId = (englishTitle: keyof typeof personalBudgetingSheetTitleMap) => {
    const indonesianTitle = personalBudgetingSheetTitleMap[englishTitle];
    return (
      sheetByTitle.get(englishTitle)?.properties?.sheetId ??
      sheetByTitle.get(indonesianTitle)?.properties?.sheetId
    );
  };
  const systemRanges: sheets_v4.Schema$GridRange[] = [
    { sheetId: getSheetId("Budget Planning") },
    { sheetId: getSheetId("Dashboard") },
    { sheetId: getSheetId("Calculation") },
    { sheetId: getSheetId("HelperLists") },
    {
      sheetId: trackingSheetId,
      startRowIndex: 0,
      endRowIndex: 9,
      startColumnIndex: 2,
      endColumnIndex: 10,
    },
    {
      sheetId: getSheetId("SETUP"),
      startRowIndex: 0,
      endRowIndex: 11,
      startColumnIndex: 2,
      endColumnIndex: 8,
    },
  ].filter((range) => range.sheetId !== undefined && range.sheetId !== null);
  const userDataRanges: sheets_v4.Schema$GridRange[] = [
    {
      sheetId: getSheetId("SETUP"),
      startRowIndex: 10,
      endRowIndex: 24,
      startColumnIndex: 3,
      endColumnIndex: 6,
    },
    {
      sheetId: trackingSheetId,
      startRowIndex: 9,
      endRowIndex: 3000,
      startColumnIndex: 4,
      endColumnIndex: 5,
    },
    {
      sheetId: trackingSheetId,
      startRowIndex: 9,
      endRowIndex: 3000,
      startColumnIndex: 6,
      endColumnIndex: 7,
    },
  ].filter((range) => range.sheetId !== undefined && range.sheetId !== null);

  const requests: sheets_v4.Schema$Request[] = [
    {
      updateSpreadsheetProperties: {
        // Bahasa diterapkan lewat judul, label, rumus, dan format di bawah.
        // Google Sheets API menolak kode locale Indonesia pada sebagian akun.
        properties: { timeZone: "Asia/Jakarta" },
        fields: "timeZone",
      },
    },
  ];

  for (const [sourceTitle, targetTitle] of Object.entries(
    personalBudgetingSheetTitleMap,
  )) {
    const sheet = sheetByTitle.get(sourceTitle);
    const sheetId = sheet?.properties?.sheetId;
    if (sheetId !== undefined && sheetId !== null) {
      requests.push({
        updateSheetProperties: {
          properties: { sheetId, title: targetTitle },
          fields: "title",
        },
      });
    }
  }

  for (const sheet of metadata.data.sheets ?? []) {
    const sheetId = sheet.properties?.sheetId;
    if (sheetId === undefined || sheetId === null) continue;

    for (const [index, rule] of (sheet.conditionalFormats ?? []).entries()) {
      const localized = localizeConditionalFormatRule(rule);
      if (localized) {
        requests.push({
          updateConditionalFormatRule: {
            sheetId,
            index,
            rule: localized,
          },
        });
      }
    }
  }

  for (const [find, replacement] of personalBudgetingTextTranslations) {
    for (const range of systemRanges) {
      requests.push({
        findReplace: {
          find,
          replacement,
          matchCase: true,
          matchEntireCell: false,
          searchByRegex: false,
          includeFormulas: true,
          range,
        },
      });
    }
    for (const range of userDataRanges) {
      requests.push({
        findReplace: {
          find,
          replacement,
          matchCase: true,
          matchEntireCell: true,
          searchByRegex: false,
          includeFormulas: false,
          range,
        },
      });
    }
  }

  requests.push({
    setDataValidation: {
      range: {
        sheetId: trackingSheetId,
        startRowIndex: 9,
        endRowIndex: 3000,
        startColumnIndex: 4,
        endColumnIndex: 5,
      },
      rule: {
        condition: {
          type: "ONE_OF_LIST",
          values: ["Pemasukan", "Pengeluaran", "Tabungan"].map((value) => ({
            userEnteredValue: value,
          })),
        },
        strict: true,
        showCustomUi: true,
      },
    },
  });

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests },
  });

  const income = defaultCategories.slice(0, 6).map((category) => category[1]);
  const expenses = defaultCategories.slice(6, 19).map((category) => category[1]);
  const savings = defaultCategories.slice(19).map((category) => category[1]);
  const categoryValues = Array.from({ length: 13 }, (_, index) => [
    income[index] ?? "",
    expenses[index] ?? "",
    savings[index] ?? "",
  ]);
  const monthLabels = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const monthHeaderData = personalBudgetingYearStartColumns.map(
    (startColumn) => {
      const start = columnNumberToLetter(startColumn);
      const end = columnNumberToLetter(startColumn + 12);
      const values = monthLabels.map((label, index) => {
        const column = columnNumberToLetter(startColumn + index);
        return `=IF(${column}6=0,"${label} ✔","${label}")`;
      });
      values.push(`=IF(${end}6=0,"Total ✔","Total")`);
      return {
        range: `'Perencanaan Anggaran'!${start}5:${end}5`,
        values: [values],
      };
    },
  );

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data: [
        { range: "PENGATURAN!C1", values: [["Pengaturan"]] },
        { range: "PENGATURAN!C5", values: [["Umum"]] },
        { range: "PENGATURAN!D7", values: [["Tahun:"]] },
        { range: "PENGATURAN!H7", values: [["Atur tahun awal (yyyy)"]] },
        { range: "PENGATURAN!D9", values: [["Kategori:"]] },
        ...(clearTemplateGuidance
          ? [
              {
                range: "PENGATURAN!D11:F24",
                values: [
                  ["Pemasukan", "Pengeluaran", "Tabungan"],
                  ...categoryValues,
                ],
              },
            ]
          : []),
        {
          range: "PENGATURAN!H11",
          values: [[
            "Kategori boleh diubah, tetapi jumlah baris kategori jangan ditambah atau dikurangi.",
          ]],
        },
        {
          range: "'Perencanaan Anggaran'!C1",
          values: [["Perencanaan Anggaran"]],
        },
        ...monthHeaderData,
        {
          range: "'Catatan Transaksi'!C1",
          values: [["Catatan Transaksi"]],
        },
        {
          range: "'Catatan Transaksi'!C5:J7",
          values: [
            ["Hari Ini", "", "Total Pengeluaran", "", "Saldo Saat Ini"],
            [],
            ["", "", "", "", "", "", "", "Jangan ubah kolom ini 👇🏼"],
          ],
        },
        {
          range: "'Catatan Transaksi'!C9:J9",
          values: [[
            "Tanggal",
            "",
            "Tipe",
            "",
            "Kategori",
            "Catatan",
            "Jumlah",
            "Saldo",
          ]],
        },
        {
          range: "Dasbor!Y1:AF4",
          values: [
            ["Dasbor"],
            [],
            [],
            [
              "💰 Total Pemasukan",
              "",
              "💸 Total Pengeluaran",
              "",
              "🔒 Total Tabungan",
              "",
              "Tingkat Tabungan",
              "Pilih Tahun ➡",
            ],
          ],
        },
        { range: "Dasbor!AF6", values: [["Pilih Bulan ➡"]] },
        { range: "Dasbor!AI6", values: [["👈🏼 Fokus pada bulan yang dipilih."]] },
        {
          range: "Dasbor!Y9",
          values: [[
            '="Rincian - "&IF(selected_period="Total Tahun",selected_year&" (Total Tahun)",period_display&" "&selected_year)',
          ]],
        },
        {
          range: "Dasbor!AI9",
          values: [[
            '="Ringkasan - "&IF(selected_period="Total Tahun",selected_year&" (Total Tahun)",period_display&" "&selected_year)',
          ]],
        },
        {
          range: "Perhitungan!D7",
          values: [['=IF(D6=0,"","("&DAYS(D5,D6)&" hari lalu)")']],
        },
        {
          range: "Perhitungan!D9",
          values: [[
            '=IF(D8>0,"Masih ada dana yang perlu dialokasikan 😎",IF(D8=0,"Semua pemasukan sudah dialokasikan. Bagus 👍🏼","✋🏼 Pengeluaran Anda melebihi pemasukan!"))',
          ]],
        },
        { range: "'Daftar Bantuan'!B2", values: [["Pilihan Tahun"]] },
        { range: "'Daftar Bantuan'!B3", values: [["Tahun Berjalan"]] },
        { range: "'Daftar Bantuan'!B11", values: [["Pilihan Bulan"]] },
        { range: "'Daftar Bantuan'!B12", values: [["Total Tahun"]] },
        { range: "'Daftar Bantuan'!B13", values: [["Bulan Berjalan"]] },
      ],
    },
  });

  if (clearTemplateGuidance) {
    await sheets.spreadsheets.values.batchClear({
      spreadsheetId,
      requestBody: { ranges: ["PENGATURAN!D26:H40"] },
    });
  }
}

export async function translateConnectedSheetToIndonesian(userId: string) {
  const storage = await getStorageConfig(userId);
  if (!storage) throw new Error("Hubungkan Google Sheet terlebih dahulu.");
  if (storage.schema !== "personal-budgeting") {
    throw new Error("Terjemahan otomatis hanya tersedia untuk format Perencanaan Anggaran.");
  }

  const auth = await getOAuthClient(userId);
  const drive = google.drive({ version: "v3", auth });
  const sheets = google.sheets({ version: "v4", auth });
  const language = await getPersonalBudgetingLanguage(
    sheets,
    storage.spreadsheetId,
    storage.sheetLanguage,
  );

  if (language === "id") return { translated: false, backupId: null };

  const backupName = `${storage.spreadsheetTitle} - Cadangan sebelum terjemahan`;
  const escapedBackupName = backupName.replaceAll("'", "\\'");
  const existingBackups = await drive.files.list({
    q: `name = '${escapedBackupName}' and trashed = false`,
    spaces: "drive",
    orderBy: "createdTime desc",
    pageSize: 1,
    fields: "files(id)",
  });
  let backupId = existingBackups.data.files?.[0]?.id ?? null;

  if (!backupId) {
    const backup = await drive.files.copy({
      fileId: storage.spreadsheetId,
      requestBody: { name: backupName },
      fields: "id",
    });
    backupId = backup.data.id ?? null;
  }

  if (!backupId) throw new Error("Google tidak mengembalikan ID file cadangan.");

  try {
    await localizePersonalBudgetingSpreadsheet(
      sheets,
      storage.spreadsheetId,
      false,
    );
  } catch (error) {
    console.error(
      "Migrasi Bahasa Indonesia gagal setelah cadangan dibuat",
      getGoogleErrorDetails(error),
    );
    throw new Error("Migrasi gagal. File cadangan tetap tersedia di Google Drive.");
  }

  return { translated: true, backupId };
}

export async function createFlatManagedSpreadsheet(userId: string, userName: string) {
  const sheets = await getSheetsClient(userId);
  const currentMonth = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  const created = await sheets.spreadsheets.create({
    requestBody: {
      properties: {
        title: `Arus - ${userName}`,
        timeZone: "Asia/Jakarta",
      },
      sheets: [
        {
          properties: {
            sheetId: 0,
            title: "README",
            gridProperties: { rowCount: 40, columnCount: 5 },
          },
        },
        {
          properties: {
            sheetId: 1,
            title: "Transaksi",
            gridProperties: { rowCount: 300, columnCount: 6, frozenRowCount: 1 },
          },
        },
        {
          properties: {
            sheetId: 2,
            title: "Kategori",
            gridProperties: { rowCount: 500, columnCount: 3, frozenRowCount: 1 },
          },
        },
        {
          properties: {
            sheetId: 3,
            title: "Anggaran Bulanan",
            gridProperties: { rowCount: 120, columnCount: 4, frozenRowCount: 1 },
          },
        },
        {
          properties: {
            sheetId: 4,
            title: "Dashboard",
            gridProperties: { rowCount: 60, columnCount: 12 },
          },
        },
      ],
    },
    fields: "spreadsheetId,properties.title,spreadsheetUrl",
  });

  const spreadsheetId = created.data.spreadsheetId;
  if (!spreadsheetId) throw new Error("Google tidak mengembalikan Spreadsheet ID.");

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data: [
        {
          range: "README!B2:C22",
          values: [
            ["Template Arus — Pencatatan Keuangan Pribadi"],
            [
              "Struktur flat & predictable — aman untuk dibaca-tulis lewat Google Sheets API / web app",
            ],
            [],
            [],
            ["Cara pakai (manual):"],
            ["1.", "Isi transaksi harian di tab 'Transaksi'."],
            ["2.", "Kelola daftar kategori di tab 'Kategori'."],
            ["3.", "Isi target opsional di tab 'Anggaran Bulanan'."],
            ["4.", "Tab 'Dashboard' dihitung otomatis — jangan diedit manual."],
            ["5.", "Nama tab dan urutan kolom dipakai oleh aplikasi."],
            [],
            ["Catatan integrasi:"],
            ["-", "ID transaksi ditulis sebagai UUID oleh server."],
            ["-", "Header tabel selalu di baris 1."],
            ["-", "Jangan menyisipkan atau mengubah urutan kolom."],
            ["-", "Maksimum awal 299 transaksi dan 119 baris anggaran."],
            [],
            ["Keamanan:"],
            ["-", "File ini dimiliki akun Google Anda."],
            ["-", "Aplikasi hanya mengaksesnya melalui izin OAuth Anda."],
            ["-", "Putuskan akses aplikasi kapan saja dari akun Google."],
          ],
        },
        { range: "Transaksi!A1:F1", values: [[...expectedHeaders.Transaksi]] },
        {
          range: "Transaksi!A2:A300",
          values: Array.from({ length: 299 }, (_, index) => [
            `=IF(B${index + 2}="","",ROW()-1)`,
          ]),
        },
        {
          range: "Kategori!A1:C1",
          values: [[...expectedHeaders.Kategori]],
        },
        {
          range: "Kategori!A2:A500",
          values: Array.from({ length: 499 }, (_, index) => [
            `=IF(B${index + 2}="","",ROW()-1)`,
          ]),
        },
        {
          range: "Kategori!B2:C25",
          values: defaultCategories.map(([, name, type]) => [name, type]),
        },
        {
          range: "'Anggaran Bulanan'!A1:D1",
          values: [[...expectedHeaders["Anggaran Bulanan"]]],
        },
        {
          range: "'Anggaran Bulanan'!A2:A120",
          values: Array.from({ length: 119 }, (_, index) => [
            `=IF(B${index + 2}="","",ROW()-1)`,
          ]),
        },
        {
          range: "Dashboard!B2:C8",
          values: [
            ["Dasbor Arus"],
            ["Otomatis terhitung dari tab Transaksi — jangan diedit manual"],
            [],
            [
              "Total Pemasukan",
              '=SUMIF(Transaksi!$C$2:$C$300,"Pemasukan",Transaksi!$E$2:$E$300)',
            ],
            [
              "Total Pengeluaran",
              '=SUMIF(Transaksi!$C$2:$C$300,"Pengeluaran",Transaksi!$E$2:$E$300)',
            ],
            [
              "Total Tabungan",
              '=SUMIF(Transaksi!$C$2:$C$300,"Tabungan",Transaksi!$E$2:$E$300)',
            ],
            ["Saldo Bersih", "=C5-C6-C7"],
          ],
        },
        {
          range: "Dashboard!B11:C25",
          values: [
            ["Pengeluaran per Kategori"],
            ["Kategori", "Total"],
            ...expenseCategories.map((category, index) => [
              category,
              `=SUMIFS(Transaksi!$E$2:$E$300,Transaksi!$C$2:$C$300,"Pengeluaran",Transaksi!$D$2:$D$300,B${index + 13})`,
            ]),
          ],
        },
        {
          range: "Dashboard!B27:C34",
          values: [
            ["Pemasukan per Kategori"],
            ["Kategori", "Total"],
            ...incomeCategories.map((category, index) => [
              category,
              `=SUMIFS(Transaksi!$E$2:$E$300,Transaksi!$C$2:$C$300,"Pemasukan",Transaksi!$D$2:$D$300,B${index + 29})`,
            ]),
          ],
        },
        {
          range: "Dashboard!B36:D40",
          values: [
            [`Realisasi vs Anggaran (${currentMonth})`],
            ["Kategori", "Anggaran", "Realisasi"],
            ...["Makanan & Belanja Bulanan", "Tempat Tinggal", "Transportasi"].map(
              (category, index) => [
                category,
                `=SUMIFS('Anggaran Bulanan'!$D$2:$D$120,'Anggaran Bulanan'!$B$2:$B$120,"${currentMonth}",'Anggaran Bulanan'!$C$2:$C$120,B${index + 38})`,
                `=SUMIFS(Transaksi!$E$2:$E$300,Transaksi!$C$2:$C$300,"Pengeluaran",Transaksi!$D$2:$D$300,B${index + 38})`,
              ],
            ),
          ],
        },
      ],
    },
  });

  const headerFormat = {
    backgroundColor: { red: 0.09, green: 0.42, blue: 0.27 },
    textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true },
    horizontalAlignment: "CENTER",
  };

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        ...[1, 2, 3].map((sheetId) => ({
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: headerFormat },
            fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
          },
        })),
        {
          repeatCell: {
            range: { sheetId: 1, startRowIndex: 1, endRowIndex: 300, startColumnIndex: 4, endColumnIndex: 5 },
            cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: '"Rp" #,##0' } } },
            fields: "userEnteredFormat.numberFormat",
          },
        },
        {
          repeatCell: {
            range: { sheetId: 3, startRowIndex: 1, endRowIndex: 120, startColumnIndex: 3, endColumnIndex: 4 },
            cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: '"Rp" #,##0' } } },
            fields: "userEnteredFormat.numberFormat",
          },
        },
        {
          repeatCell: {
            range: { sheetId: 4, startColumnIndex: 2, endColumnIndex: 4 },
            cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: '"Rp" #,##0' } } },
            fields: "userEnteredFormat.numberFormat",
          },
        },
        {
          repeatCell: {
            range: { sheetId: 4, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 1, endColumnIndex: 4 },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.09, green: 0.42, blue: 0.27 },
                textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true, fontSize: 16 },
              },
            },
            fields: "userEnteredFormat(backgroundColor,textFormat)",
          },
        },
        {
          setDataValidation: {
            range: { sheetId: 1, startRowIndex: 1, endRowIndex: 300, startColumnIndex: 2, endColumnIndex: 3 },
            rule: {
              condition: {
                type: "ONE_OF_LIST",
                values: ["Pemasukan", "Pengeluaran", "Tabungan"].map((value) => ({ userEnteredValue: value })),
              },
              strict: true,
              showCustomUi: true,
            },
          },
        },
        {
          setDataValidation: {
            range: { sheetId: 1, startRowIndex: 1, endRowIndex: 300, startColumnIndex: 3, endColumnIndex: 4 },
            rule: {
              condition: { type: "ONE_OF_RANGE", values: [{ userEnteredValue: "=Kategori!$B$2:$B$25" }] },
              strict: true,
              showCustomUi: true,
            },
          },
        },
        {
          setDataValidation: {
            range: { sheetId: 2, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 2, endColumnIndex: 3 },
            rule: {
              condition: {
                type: "ONE_OF_LIST",
                values: ["Pemasukan", "Pengeluaran", "Tabungan"].map((value) => ({ userEnteredValue: value })),
              },
              strict: true,
              showCustomUi: true,
            },
          },
        },
        {
          setDataValidation: {
            range: { sheetId: 3, startRowIndex: 1, endRowIndex: 120, startColumnIndex: 2, endColumnIndex: 3 },
            rule: {
              condition: { type: "ONE_OF_RANGE", values: [{ userEnteredValue: "=Kategori!$B$2:$B$25" }] },
              strict: true,
              showCustomUi: true,
            },
          },
        },
        ...[0, 1, 2, 3, 4].map((sheetId) => ({
          autoResizeDimensions: {
            dimensions: { sheetId, dimension: "COLUMNS", startIndex: 0 },
          },
        })),
        {
          addChart: {
            chart: {
              spec: {
                title: "Pengeluaran per Kategori",
                pieChart: {
                  legendPosition: "RIGHT_LEGEND",
                  domain: { sourceRange: { sources: [{ sheetId: 4, startRowIndex: 12, endRowIndex: 25, startColumnIndex: 1, endColumnIndex: 2 }] } },
                  series: { sourceRange: { sources: [{ sheetId: 4, startRowIndex: 12, endRowIndex: 25, startColumnIndex: 2, endColumnIndex: 3 }] } },
                },
              },
              position: {
                overlayPosition: {
                  anchorCell: { sheetId: 4, rowIndex: 10, columnIndex: 4 },
                  widthPixels: 520,
                  heightPixels: 300,
                },
              },
            },
          },
        },
        {
          addChart: {
            chart: {
              spec: {
                title: "Ringkasan Arus Keuangan",
                basicChart: {
                  chartType: "COLUMN",
                  legendPosition: "NO_LEGEND",
                  domains: [{ domain: { sourceRange: { sources: [{ sheetId: 4, startRowIndex: 4, endRowIndex: 7, startColumnIndex: 1, endColumnIndex: 2 }] } } }],
                  series: [{ series: { sourceRange: { sources: [{ sheetId: 4, startRowIndex: 4, endRowIndex: 7, startColumnIndex: 2, endColumnIndex: 3 }] } }, targetAxis: "LEFT_AXIS" }],
                },
              },
              position: {
                overlayPosition: {
                  anchorCell: { sheetId: 4, rowIndex: 27, columnIndex: 4 },
                  widthPixels: 520,
                  heightPixels: 280,
                },
              },
            },
          },
        },
      ],
    },
  });

  return {
    spreadsheetId,
    title: created.data.properties?.title ?? `Arus - ${userName}`,
    schema: "flat" as const,
  };
}

export async function createManagedSpreadsheet(userId: string, userName: string) {
  const auth = await getOAuthClient(userId);
  const drive = google.drive({ version: "v3", auth });
  const sheets = google.sheets({ version: "v4", auth });
  const title = `Arus - ${userName}`;
  let spreadsheetId: string | undefined;

  try {
    const created = await drive.files.create({
      requestBody: {
        name: title,
        mimeType: "application/vnd.google-apps.spreadsheet",
      },
      media: {
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body: createReadStream(personalBudgetingTemplatePath),
      },
      fields: "id,name",
    });

    spreadsheetId = created.data.id ?? undefined;
    if (!spreadsheetId) {
      throw new Error("Google tidak mengembalikan Spreadsheet ID.");
    }

    const metadata = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: "sheets.properties(sheetId,title)",
    });
    const readmeSheet = metadata.data.sheets?.find((sheet) =>
      /^(read\s*me!?|readme)$/i.test(sheet.properties?.title ?? ""),
    );
    const readmeSheetId = readmeSheet?.properties?.sheetId;

    if (readmeSheetId === undefined || readmeSheetId === null) {
      throw new Error("Tab READ ME! tidak ditemukan pada template.");
    }

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ deleteSheet: { sheetId: readmeSheetId } }],
      },
    });

    await localizePersonalBudgetingSpreadsheet(sheets, spreadsheetId);

    const planningRows = ["10:15", "20:32", "37:41"];
    const monthColumns = ["E:P", "S:AD", "AG:AR", "AU:BF", "BI:BT"];
    await sheets.spreadsheets.values.batchClear({
      spreadsheetId,
      requestBody: {
        ranges: [
          "'Catatan Transaksi'!C10:C3000",
          "'Catatan Transaksi'!E10:E3000",
          "'Catatan Transaksi'!G10:I3000",
          ...planningRows.flatMap((rows) =>
            monthColumns.map(
              (columns) => `'Perencanaan Anggaran'!${columns.split(":")[0]}${rows.split(":")[0]}:${columns.split(":")[1]}${rows.split(":")[1]}`,
            ),
          ),
        ],
      },
    });

    const currentYear = Number(
      new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
      }).format(new Date()),
    );
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: "PENGATURAN!F7",
      valueInputOption: "RAW",
      requestBody: { values: [[currentYear]] },
    });

    return {
      spreadsheetId,
      title: created.data.name ?? title,
      schema: "personal-budgeting" as const,
      sheetLanguage: "id" as const,
    };
  } catch (error) {
    if (spreadsheetId) {
      try {
        await drive.files.delete({ fileId: spreadsheetId });
      } catch (cleanupError) {
        console.error(
          "Gagal membersihkan Sheet yang tidak selesai dibuat",
          getGoogleErrorDetails(cleanupError),
        );
      }
    }

    throw error;
  }
}

function parseAmount(value: unknown) {
  const normalized = String(value ?? "").replace(/[^0-9-]/g, "");
  const amount = Number(normalized);
  return Number.isSafeInteger(amount) ? amount : 0;
}

function normalizeType(value: unknown): TransactionType | null {
  const type = String(value ?? "").trim().toLowerCase();
  if (type === "pemasukan" || type === "income") return "Pemasukan";
  if (type === "pengeluaran" || type === "expense" || type === "expenses") {
    return "Pengeluaran";
  }
  if (type === "tabungan" || type === "saving" || type === "savings") {
    return "Tabungan";
  }
  return null;
}

function toPersonalBudgetingType(
  type: TransactionType,
  language: SheetLanguage,
) {
  if (language === "id") return type;
  if (type === "Pemasukan") return "Income";
  if (type === "Pengeluaran") return "Expenses";
  return "Savings";
}

function getJakartaYearMonth() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());

  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
  };
}

function columnNumberToLetter(columnNumber: number) {
  let value = columnNumber;
  let result = "";

  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }

  return result;
}

export async function getBudgetPlanning(
  userId: string,
): Promise<BudgetPlanningData | null> {
  const storage = await getStorageConfig(userId);
  if (!storage) return null;

  const sheets = await getSheetsClient(userId);
  const schema = await getStorageSchema(
    sheets,
    storage.spreadsheetId,
    storage.schema,
  );
  if (schema !== "personal-budgeting") return null;
  const names = await getPersonalBudgetingNames(
    sheets,
    storage.spreadsheetId,
    storage.sheetLanguage,
  );

  const [setup, planning] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId: storage.spreadsheetId,
      range: `${names.setup}!F7`,
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId: storage.spreadsheetId,
      range: `'${names.planning}'!C9:BU42`,
    }),
  ]);
  const startYear = Number(setup.data.values?.[0]?.[0]);
  if (!Number.isInteger(startYear)) {
    throw new Error("Tahun awal pada PENGATURAN tidak valid.");
  }

  const years = Array.from({ length: 5 }, (_, index) => startYear + index);
  const rows = planning.data.values ?? [];
  const categories = budgetCategoryRows.flatMap(({ row, type }) => {
    const sheetRow = rows[row - 9] ?? [];
    const name = String(sheetRow[0] ?? "").trim();
    if (!name) return [];

    return [
      {
        row,
        name,
        type,
        amounts: personalBudgetingYearStartColumns.map((startColumn) =>
          Array.from({ length: 12 }, (_, monthIndex) =>
            parseAmount(sheetRow[startColumn - 3 + monthIndex]),
          ),
        ),
      },
    ];
  });
  const current = getJakartaYearMonth();

  return {
    sheetLanguage: names.language,
    years,
    defaultYear: years.includes(current.year) ? current.year : years[0],
    defaultMonth: current.month,
    categories,
  };
}

export async function updateBudgetPlanning(
  userId: string,
  input: {
    year: number;
    month: number;
    amounts: Array<{ row: number; amount: number }>;
  },
) {
  const storage = await getStorageConfig(userId);
  if (!storage) throw new Error("Hubungkan Google Sheet terlebih dahulu.");

  const sheets = await getSheetsClient(userId);
  const schema = await getStorageSchema(
    sheets,
    storage.spreadsheetId,
    storage.schema,
  );
  if (schema !== "personal-budgeting") {
    throw new Error("Editor anggaran web memerlukan format Perencanaan Anggaran.");
  }
  const names = await getPersonalBudgetingNames(
    sheets,
    storage.spreadsheetId,
    storage.sheetLanguage,
  );

  const setup = await sheets.spreadsheets.values.get({
    spreadsheetId: storage.spreadsheetId,
    range: `${names.setup}!F7`,
  });
  const startYear = Number(setup.data.values?.[0]?.[0]);
  const yearIndex = input.year - startYear;
  const allowedRows = new Set(budgetCategoryRows.map(({ row }) => row));
  const amountsByRow = new Map(input.amounts.map((item) => [item.row, item.amount]));

  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(input.month) ||
    input.month < 1 ||
    input.month > 12 ||
    yearIndex < 0 ||
    yearIndex >= personalBudgetingYearStartColumns.length ||
    input.amounts.length !== budgetCategoryRows.length ||
    amountsByRow.size !== budgetCategoryRows.length ||
    input.amounts.some(
      ({ row, amount }) =>
        !allowedRows.has(row) ||
        !Number.isSafeInteger(amount) ||
        amount < 0,
    )
  ) {
    throw new Error("Data anggaran tidak valid.");
  }

  const columnNumber =
    personalBudgetingYearStartColumns[yearIndex] + input.month - 1;
  const column = columnNumberToLetter(columnNumber);
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: storage.spreadsheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data: budgetCategoryRows.map(({ row }) => ({
        range: `'${names.planning}'!${column}${row}`,
        values: [[amountsByRow.get(row) || ""]],
      })),
    },
  });
}

export async function getTransactions(
  userId: string,
): Promise<FinanceTransaction[]> {
  const storage = await getStorageConfig(userId);
  if (!storage) return [];

  const sheets = await getSheetsClient(userId);
  const schema = await getStorageSchema(
    sheets,
    storage.spreadsheetId,
    storage.schema,
  );
  const names =
    schema === "personal-budgeting"
      ? await getPersonalBudgetingNames(
          sheets,
          storage.spreadsheetId,
          storage.sheetLanguage,
        )
      : null;
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: storage.spreadsheetId,
    range:
      schema === "personal-budgeting"
        ? `'${names?.tracking}'!C10:J3000`
        : "Transaksi!A2:F300",
  });

  return (response.data.values ?? []).flatMap((row, index) => {
    if (schema === "personal-budgeting") {
      const type = normalizeType(row[2]);
      if (!row[0] || !type || !row[6]) return [];

      return [
        {
          id: `budget-tracking-${index + 10}`,
          date: String(row[0]),
          type,
          category: String(row[4] ?? "Tanpa kategori"),
          amount: parseAmount(row[6]),
          note: String(row[5] ?? ""),
        },
      ];
    }

    const type = normalizeType(row[2]);
    if (!row[0] || !type) return [];

    return [
      {
        id: String(row[0]),
        date: String(row[1] ?? ""),
        type,
        category: String(row[3] ?? "Tanpa kategori"),
        amount: parseAmount(row[4]),
        note: String(row[5] ?? ""),
      },
    ];
  });
}

function buildFinanceOverview(
  transactions: FinanceTransaction[],
): FinanceOverview {
  const income = transactions
    .filter((item) => item.type === "Pemasukan")
    .reduce((total, item) => total + item.amount, 0);
  const expense = transactions
    .filter((item) => item.type === "Pengeluaran")
    .reduce((total, item) => total + item.amount, 0);
  const savings = transactions
    .filter((item) => item.type === "Tabungan")
    .reduce((total, item) => total + item.amount, 0);

  return {
    balance: income - expense - savings,
    income,
    expense,
    savings,
    transactionCount: transactions.length,
    recentTransactions: transactions.slice(-8).reverse(),
  };
}

function parseTransactionDate(value: string) {
  const normalized = value.trim();
  const iso = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }

  const numeric = normalized.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (numeric) {
    const first = Number(numeric[1]);
    const second = Number(numeric[2]);
    const year = Number(numeric[3]);
    const day = first > 12 ? first : second;
    const month = first > 12 ? second : first;
    const date = new Date(Date.UTC(year, month - 1, day));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const timestamp = Date.parse(normalized);
  if (Number.isNaN(timestamp)) return null;
  const date = new Date(timestamp);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function buildMonthlyCashflow(
  transactions: FinanceTransaction[],
): FinanceMonthSummary[] {
  const validDates = transactions
    .map((transaction) => parseTransactionDate(transaction.date))
    .filter((date): date is Date => date !== null);
  const anchor = validDates.length
    ? validDates.reduce((latest, date) =>
        date.getTime() > latest.getTime() ? date : latest,
      )
    : new Date();
  const monthFormatter = new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - (5 - index), 1),
    );
    return {
      key: monthKey(date),
      label: monthFormatter.format(date).replace(" ", " ’"),
      income: 0,
      expense: 0,
      savings: 0,
      net: 0,
    } satisfies FinanceMonthSummary;
  });
  const summaries = new Map(months.map((month) => [month.key, month]));

  for (const transaction of transactions) {
    const date = parseTransactionDate(transaction.date);
    const summary = date ? summaries.get(monthKey(date)) : undefined;
    if (!summary) continue;

    if (transaction.type === "Pemasukan") summary.income += transaction.amount;
    if (transaction.type === "Pengeluaran") summary.expense += transaction.amount;
    if (transaction.type === "Tabungan") summary.savings += transaction.amount;
    summary.net = summary.income - summary.expense - summary.savings;
  }

  return months;
}

function buildExpenseCategories(
  transactions: FinanceTransaction[],
): FinanceCategorySummary[] {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.type !== "Pengeluaran") continue;
    totals.set(
      transaction.category,
      (totals.get(transaction.category) ?? 0) + transaction.amount,
    );
  }

  const totalExpense = Array.from(totals.values()).reduce(
    (total, amount) => total + amount,
    0,
  );

  return Array.from(totals.entries())
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([category, amount]) => ({
      category,
      amount,
      share: totalExpense ? Math.round((amount / totalExpense) * 100) : 0,
    }));
}

export async function getFinanceAnalytics(
  userId: string,
): Promise<FinanceAnalytics> {
  const transactions = await getTransactions(userId);
  return {
    overview: buildFinanceOverview(transactions),
    monthlyCashflow: buildMonthlyCashflow(transactions),
    expenseCategories: buildExpenseCategories(transactions),
  };
}

export async function getFinanceOverview(userId: string): Promise<FinanceOverview> {
  return buildFinanceOverview(await getTransactions(userId));
}

export async function getCategories(userId: string): Promise<CategoryOption[]> {
  const storage = await getStorageConfig(userId);
  if (!storage) return [];

  const sheets = await getSheetsClient(userId);
  const schema = await getStorageSchema(
    sheets,
    storage.spreadsheetId,
    storage.schema,
  );
  const names =
    schema === "personal-budgeting"
      ? await getPersonalBudgetingNames(
          sheets,
          storage.spreadsheetId,
          storage.sheetLanguage,
        )
      : null;
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: storage.spreadsheetId,
    range:
      schema === "personal-budgeting"
        ? `${names?.setup}!D11:F24`
        : "Kategori!B2:C500",
  });

  if (schema === "personal-budgeting") {
    const rows = response.data.values ?? [];
    const types = (rows[0] ?? []).map(normalizeType);

    return rows.slice(1).flatMap((row) =>
      row.flatMap((value, columnIndex) => {
        const name = String(value ?? "").trim();
        const type = types[columnIndex];
        return name && type ? [{ name, type }] : [];
      }),
    );
  }

  return (response.data.values ?? []).flatMap((row) => {
    const type = normalizeType(row[1]);
    const name = String(row[0] ?? "").trim();
    return name && type ? [{ name, type }] : [];
  });
}

export async function appendTransaction(
  userId: string,
  input: {
    date: string;
    type: TransactionType;
    category: string;
    amount: number;
    note: string;
  },
) {
  const storage = await getStorageConfig(userId);
  if (!storage) throw new Error("Hubungkan Google Sheet terlebih dahulu.");

  const sheets = await getSheetsClient(userId);
  const schema = await getStorageSchema(
    sheets,
    storage.spreadsheetId,
    storage.schema,
  );

  if (schema === "personal-budgeting") {
    const names = await getPersonalBudgetingNames(
      sheets,
      storage.spreadsheetId,
      storage.sheetLanguage,
    );
    const [dateColumn, categoryRows] = await Promise.all([
      sheets.spreadsheets.values.get({
        spreadsheetId: storage.spreadsheetId,
        range: `'${names.tracking}'!C10:C3000`,
      }),
      sheets.spreadsheets.values.get({
        spreadsheetId: storage.spreadsheetId,
        range: `${names.setup}!D11:F24`,
      }),
    ]);
    const rows = categoryRows.data.values ?? [];
    const categoryTypes = (rows[0] ?? []).map(normalizeType);
    const categoryIsValid = rows.slice(1).some((row) =>
      row.some(
        (value, columnIndex) =>
          String(value ?? "").trim() === input.category &&
          categoryTypes[columnIndex] === input.type,
      ),
    );

    if (!categoryIsValid) {
      throw new Error("Kategori tidak cocok dengan tipe transaksi.");
    }

    const dates = dateColumn.data.values ?? [];
    const firstGap = dates.findIndex((row) => !row[0]);
    const offset = firstGap >= 0 ? firstGap : dates.length;

    if (offset >= 2991) {
      throw new Error("Batas 2.991 transaksi pada template sudah tercapai.");
    }

    const targetRow = offset + 10;
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: storage.spreadsheetId,
      requestBody: {
        valueInputOption: "USER_ENTERED",
        data: [
          {
            range: `'${names.tracking}'!C${targetRow}`,
            values: [[input.date]],
          },
          {
            range: `'${names.tracking}'!E${targetRow}`,
            values: [[toPersonalBudgetingType(input.type, names.language)]],
          },
          {
            range: `'${names.tracking}'!G${targetRow}:I${targetRow}`,
            values: [[input.category, input.note, input.amount]],
          },
        ],
      },
    });
    return;
  }

  const [dateColumn, categoryRows] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId: storage.spreadsheetId,
      range: "Transaksi!B2:B300",
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId: storage.spreadsheetId,
      range: "Kategori!B2:C500",
    }),
  ]);
  const categoryIsValid = (categoryRows.data.values ?? []).some(
    (row) => String(row[0] ?? "").trim() === input.category && normalizeType(row[1]) === input.type,
  );

  if (!categoryIsValid) {
    throw new Error("Kategori tidak cocok dengan tipe transaksi.");
  }

  const dates = dateColumn.data.values ?? [];
  const firstGap = dates.findIndex((row) => !row[0]);
  const offset = firstGap >= 0 ? firstGap : dates.length;

  if (offset >= 299) {
    throw new Error("Batas 299 transaksi pada template sudah tercapai.");
  }

  const targetRow = offset + 2;
  await sheets.spreadsheets.values.update({
    spreadsheetId: storage.spreadsheetId,
    range: `Transaksi!A${targetRow}:F${targetRow}`,
    valueInputOption: "RAW",
    requestBody: {
      values: [
        [
          randomUUID(),
          input.date,
          input.type,
          input.category,
          input.amount,
          input.note,
        ],
      ],
    },
  });
}

export function storageLabel(mode: StorageMode) {
  return mode === "managed" ? "Sheet dari aplikasi" : "Sheet sendiri";
}

export function isGooglePermissionError(error: unknown) {
  const status = getGoogleErrorDetails(error).status;
  return status === 401 || status === 403;
}

export function getGoogleErrorDetails(error: unknown) {
  const candidate = error as {
    code?: number;
    message?: string;
    response?: {
      status?: number;
      data?: {
        error?: {
          status?: string;
          message?: string;
          errors?: Array<{ reason?: string }>;
          details?: Array<{ reason?: string }>;
        };
      };
    };
  };
  const apiError = candidate.response?.data?.error;

  return {
    status: candidate.response?.status ?? candidate.code,
    apiStatus: apiError?.status,
    reason: apiError?.errors?.[0]?.reason ?? apiError?.details?.[0]?.reason,
    message: apiError?.message ?? candidate.message ?? "Unknown Google API error",
  };
}
