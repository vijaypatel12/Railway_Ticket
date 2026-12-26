import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaInitPromise: Promise<void> | undefined;
};

/* ---------------------------------------------------------------------------
   Resolve SQLite DATABASE_URL to a single consistent absolute path.

   Why: Next.js `output: "standalone"` copies Prisma's generated client and
   `schema.prisma` into `.next/standalone/node_modules/.prisma/client/`.
   At runtime, Prisma resolves a relative `file:./dev.db` against that
   directory instead of `<project>/prisma/dev.db`, silently creating an empty
   0-byte SQLite file with no tables (P2021 on every signup/login query).
--------------------------------------------------------------------------- */
function resolveDatabaseUrl(): { url: string | undefined; isSqlite: boolean } {
  const raw = (process.env.DATABASE_URL ?? "").trim();

  if (raw && !raw.startsWith("file:")) {
    return { url: raw, isSqlite: false };
  }

  let filePart = "dev.db";
  let queryPart = "";

  if (raw.startsWith("file:")) {
    const withoutScheme = raw.slice("file:".length);
    const qIdx = withoutScheme.indexOf("?");
    if (qIdx >= 0) {
      filePart = withoutScheme.slice(0, qIdx);
      queryPart = withoutScheme.slice(qIdx);
    } else {
      filePart = withoutScheme;
    }

    if (filePart === ":memory:") {
      return { url: raw, isSqlite: true };
    }

    const isAbs =
      path.isAbsolute(filePart) ||
      filePart.startsWith("///") ||
      /^[a-zA-Z]:[\\/]/.test(filePart);

    if (isAbs) {
      return { url: raw, isSqlite: true };
    }
  }

  const normalized = filePart.replace(/\\/g, "/").replace(/^\.\//, "");
  const relativeToPrisma = normalized.startsWith("prisma/")
    ? normalized.slice("prisma/".length)
    : normalized;

  const cwd = process.cwd();
  const isStandalone =
    path.basename(cwd) === "standalone" &&
    path.basename(path.dirname(cwd)) === ".next";

  let prismaDir = path.join(cwd, "prisma");
  const standaloneDbPath = path.join(prismaDir, relativeToPrisma);
  const rootPrismaDir = path.resolve(cwd, "..", "..", "prisma");

  if (
    isStandalone &&
    !fs.existsSync(standaloneDbPath) &&
    fs.existsSync(path.join(rootPrismaDir, "schema.prisma"))
  ) {
    prismaDir = rootPrismaDir;
  }

  const absDbPath = path.resolve(prismaDir, relativeToPrisma);
  try {
    fs.mkdirSync(path.dirname(absDbPath), { recursive: true });
  } catch {
    // Ignore if filesystem forbids mkdir here; Prisma will surface any real I/O error.
  }

  return {
    url: `file:${absDbPath.replace(/\\/g, "/")}${queryPart}`,
    isSqlite: true,
  };
}

const resolvedDb = resolveDatabaseUrl();

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedDb.url ? { datasources: { db: { url: resolvedDb.url } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

const SQLITE_BOOTSTRAP_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "User_mobile_key" ON "User"("mobile")`,
  `CREATE TABLE IF NOT EXISTS "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Session_tokenHash_key" ON "Session"("tokenHash")`,
  `CREATE INDEX IF NOT EXISTS "Session_userId_idx" ON "Session"("userId")`,
  `CREATE TABLE IF NOT EXISTS "MasterPassenger" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "gender" TEXT NOT NULL,
    "berthPreference" TEXT NOT NULL DEFAULT 'NO_PREF',
    "idType" TEXT NOT NULL DEFAULT 'Aadhaar',
    "idLast4" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MasterPassenger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "MasterPassenger_userId_idx" ON "MasterPassenger"("userId")`,
  `CREATE TABLE IF NOT EXISTS "SavedTrip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "trainNo" TEXT NOT NULL,
    "trainName" TEXT NOT NULL,
    "fromCode" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "boardingCode" TEXT NOT NULL,
    "boardingName" TEXT NOT NULL,
    "toCode" TEXT NOT NULL,
    "toName" TEXT NOT NULL,
    "journeyDate" TEXT NOT NULL,
    "departTime" TEXT NOT NULL,
    "arriveTime" TEXT NOT NULL,
    "travelClass" TEXT NOT NULL,
    "quota" TEXT NOT NULL,
    "isSplit" BOOLEAN NOT NULL DEFAULT false,
    "splitSummary" TEXT,
    "passengersJson" TEXT NOT NULL,
    "contactMobile" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL DEFAULT '',
    "insuranceOpted" BOOLEAN NOT NULL DEFAULT false,
    "estimatedTotal" REAL NOT NULL,
    "gstTotal" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SavedTrip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "SavedTrip_userId_idx" ON "SavedTrip"("userId")`,
  `CREATE INDEX IF NOT EXISTS "SavedTrip_userId_createdAt_idx" ON "SavedTrip"("userId", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "TransactionRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tripId" TEXT,
    "type" TEXT NOT NULL,
    "refNo" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL DEFAULT '',
    "amount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS_DEMO',
    "metaJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TransactionRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "TransactionRecord_userId_idx" ON "TransactionRecord"("userId")`,
  `CREATE INDEX IF NOT EXISTS "TransactionRecord_userId_type_idx" ON "TransactionRecord"("userId", "type")`,
  `CREATE INDEX IF NOT EXISTS "TransactionRecord_userId_createdAt_idx" ON "TransactionRecord"("userId", "createdAt")`,
];

/* Idempotent schema guard for SQLite so a fresh or ephemeral container never
   fails auth/profile routes with P2021 if `prisma db push` wasn't run. */
export async function ensureDbReady(): Promise<void> {
  if (!resolvedDb.isSqlite) return;

  if (!globalForPrisma.prismaInitPromise) {
    globalForPrisma.prismaInitPromise = (async () => {
      for (const stmt of SQLITE_BOOTSTRAP_STATEMENTS) {
        await db.$executeRawUnsafe(stmt);
      }
    })().catch((err) => {
      globalForPrisma.prismaInitPromise = undefined;
      throw err;
    });
  }

  await globalForPrisma.prismaInitPromise;
}
