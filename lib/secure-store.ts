import "server-only";

import { neon } from "@neondatabase/serverless";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

export type StorageMode = "managed" | "own";
export type StorageSchema = "flat" | "personal-budgeting";
export type SheetLanguage = "id" | "en";

export type GoogleTokenSet = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  scope?: string;
  tokenType?: string;
};

export type UserStorageConfig = {
  mode: StorageMode;
  schema?: StorageSchema;
  sheetLanguage?: SheetLanguage;
  spreadsheetId: string;
  spreadsheetTitle: string;
  connectedAt: string;
};

type EncryptedValue = {
  version: 1;
  iv: string;
  tag: string;
  ciphertext: string;
};

type StoredUser = {
  googleTokens?: EncryptedValue;
  storage?: UserStorageConfig;
};

type UserRow = {
  google_tokens: EncryptedValue | string | null;
  storage_config: UserStorageConfig | string | null;
};

let database: ReturnType<typeof neon> | undefined;
let setupPromise: Promise<void> | undefined;

function getEncryptionKey() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET minimal 32 karakter wajib diisi.");
  }

  return createHash("sha256")
    .update("keuangan:credential-store:v1:")
    .update(secret)
    .digest();
}

function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL wajib diisi untuk penyimpanan data Arus.");
  }

  database ??= neon(databaseUrl);
  return database;
}

async function ensureStoreTable() {
  setupPromise ??= (async () => {
    const sql = getDatabase();

    await sql`
      CREATE TABLE IF NOT EXISTS arus_user_private_store (
        user_key TEXT PRIMARY KEY,
        google_tokens JSONB,
        storage_config JSONB,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;
  })();

  try {
    await setupPromise;
  } catch (error) {
    setupPromise = undefined;
    throw error;
  }
}

function getUserKey(userId: string) {
  return createHash("sha256").update(userId).digest("hex");
}

function encrypt(value: unknown): EncryptedValue {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);

  return {
    version: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

function decrypt<T>(value: EncryptedValue): T {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(value.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(value.tag, "base64"));

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(value.ciphertext, "base64")),
    decipher.final(),
  ]);

  return JSON.parse(plaintext.toString("utf8")) as T;
}

function parseJson<T>(value: T | string | null): T | null {
  if (value === null) {
    return null;
  }

  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

async function getStoredUser(userId: string): Promise<StoredUser> {
  await ensureStoreTable();
  const sql = getDatabase();
  const rows = (await sql`
    SELECT google_tokens, storage_config
    FROM arus_user_private_store
    WHERE user_key = ${getUserKey(userId)}
    LIMIT 1
  `) as UserRow[];
  const row = rows[0];

  if (!row) {
    return {};
  }

  return {
    googleTokens: parseJson<EncryptedValue>(row.google_tokens) ?? undefined,
    storage: parseJson<UserStorageConfig>(row.storage_config) ?? undefined,
  };
}

export async function saveGoogleTokens(
  userId: string,
  incoming: GoogleTokenSet,
) {
  const current = await getStoredUser(userId);
  const previous = current.googleTokens
    ? decrypt<GoogleTokenSet>(current.googleTokens)
    : {};
  const merged: GoogleTokenSet = {
    accessToken: incoming.accessToken ?? previous.accessToken,
    refreshToken: incoming.refreshToken ?? previous.refreshToken,
    expiresAt: incoming.expiresAt ?? previous.expiresAt,
    scope: incoming.scope ?? previous.scope,
    tokenType: incoming.tokenType ?? previous.tokenType,
  };
  const sql = getDatabase();

  await sql`
    INSERT INTO arus_user_private_store (user_key, google_tokens)
    VALUES (${getUserKey(userId)}, ${JSON.stringify(encrypt(merged))}::jsonb)
    ON CONFLICT (user_key) DO UPDATE SET
      google_tokens = EXCLUDED.google_tokens,
      updated_at = CURRENT_TIMESTAMP
  `;
}

export async function getGoogleTokens(userId: string) {
  const encrypted = (await getStoredUser(userId)).googleTokens;
  return encrypted ? decrypt<GoogleTokenSet>(encrypted) : null;
}

export async function saveStorageConfig(
  userId: string,
  storage: UserStorageConfig,
) {
  await ensureStoreTable();
  const sql = getDatabase();

  await sql`
    INSERT INTO arus_user_private_store (user_key, storage_config)
    VALUES (${getUserKey(userId)}, ${JSON.stringify(storage)}::jsonb)
    ON CONFLICT (user_key) DO UPDATE SET
      storage_config = EXCLUDED.storage_config,
      updated_at = CURRENT_TIMESTAMP
  `;
}

export async function getStorageConfig(userId: string) {
  return (await getStoredUser(userId)).storage ?? null;
}

export async function removeStorageConfig(userId: string) {
  await ensureStoreTable();
  const sql = getDatabase();

  await sql`
    UPDATE arus_user_private_store
    SET storage_config = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE user_key = ${getUserKey(userId)}
  `;
}
