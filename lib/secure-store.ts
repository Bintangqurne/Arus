import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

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

type StoreFile = {
  version: 1;
  users: Record<string, StoredUser>;
};

const storeDirectory = path.join(process.cwd(), "data");
const storePath = path.join(storeDirectory, "private-store.json");
let updateQueue: Promise<unknown> = Promise.resolve();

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

async function readStore(): Promise<StoreFile> {
  try {
    const content = await readFile(storePath, "utf8");
    const parsed = JSON.parse(content) as StoreFile;

    if (parsed.version !== 1 || !parsed.users) {
      throw new Error("Format credential store tidak didukung.");
    }

    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { version: 1, users: {} };
    }

    throw error;
  }
}

async function updateStore(
  updater: (store: StoreFile) => void | Promise<void>,
) {
  const operation = updateQueue.then(async () => {
    const store = await readStore();
    await updater(store);
    await mkdir(storeDirectory, { recursive: true, mode: 0o700 });

    const temporaryPath = `${storePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(store, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    await rename(temporaryPath, storePath);
  });

  updateQueue = operation.catch(() => undefined);
  await operation;
}

export async function saveGoogleTokens(
  userId: string,
  incoming: GoogleTokenSet,
) {
  await updateStore((store) => {
    const key = getUserKey(userId);
    const current = store.users[key] ?? {};
    let previous: GoogleTokenSet = {};

    if (current.googleTokens) {
      previous = decrypt<GoogleTokenSet>(current.googleTokens);
    }

    const merged: GoogleTokenSet = {
      accessToken: incoming.accessToken ?? previous.accessToken,
      refreshToken: incoming.refreshToken ?? previous.refreshToken,
      expiresAt: incoming.expiresAt ?? previous.expiresAt,
      scope: incoming.scope ?? previous.scope,
      tokenType: incoming.tokenType ?? previous.tokenType,
    };

    store.users[key] = {
      ...current,
      googleTokens: encrypt(merged),
    };
  });
}

export async function getGoogleTokens(userId: string) {
  const store = await readStore();
  const encrypted = store.users[getUserKey(userId)]?.googleTokens;
  return encrypted ? decrypt<GoogleTokenSet>(encrypted) : null;
}

export async function saveStorageConfig(
  userId: string,
  storage: UserStorageConfig,
) {
  await updateStore((store) => {
    const key = getUserKey(userId);
    store.users[key] = { ...store.users[key], storage };
  });
}

export async function getStorageConfig(userId: string) {
  const store = await readStore();
  return store.users[getUserKey(userId)]?.storage ?? null;
}

export async function removeStorageConfig(userId: string) {
  await updateStore((store) => {
    const key = getUserKey(userId);
    const current = store.users[key];

    if (current) {
      store.users[key] = { googleTokens: current.googleTokens };
    }
  });
}
