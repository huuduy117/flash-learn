import path from "node:path";
import dotenv from "dotenv";
import { Client } from "pg";
import { runner } from "node-pg-migrate";

dotenv.config({ path: path.resolve(__dirname, "../../.env.test"), quiet: true });
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const deriveTestUrl = (): string => {
  const explicit = process.env.TEST_DATABASE_URL;
  if (explicit) return explicit;

  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error(
      "Set TEST_DATABASE_URL (or DATABASE_URL) in backend/.env to run integration tests.",
    );
  }
  const url = new URL(base);
  url.pathname = "/flashcard_test";
  return url.toString();
};

const testUrl = new URL(deriveTestUrl());
const databaseName = testUrl.pathname.replace(/^\//, "") || "flashcard_test";

if (!/^[a-zA-Z0-9_]+$/.test(databaseName) || databaseName.length > 60) {
  throw new Error(`Unsafe test database name: "${databaseName}"`);
}

// Safety rail: never let a misconfigured TEST_DATABASE_URL wipe production.
if (/prod|live/i.test(databaseName)) {
  throw new Error(
    `Refusing to run tests against "${databaseName}" — the test database is dropped on every run.`,
  );
}

const adminUrl = new URL(testUrl.toString());
adminUrl.pathname = "/postgres";

const clientOptions = (url: string) => ({
  connectionString: url,
  ssl: { rejectUnauthorized: false },
});

const ensureDatabase = async (): Promise<void> => {
  const admin = new Client(clientOptions(adminUrl.toString()));
  await admin.connect();
  try {
    const { rowCount } = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [databaseName],
    );
    if (!rowCount) {
      await admin.query(`CREATE DATABASE "${databaseName}"`);
    }
  } finally {
    await admin.end();
  }
};

const resetSchema = async (): Promise<void> => {
  const client = new Client(clientOptions(testUrl.toString()));
  await client.connect();
  try {
    await client.query("DROP SCHEMA IF EXISTS public CASCADE");
    await client.query("CREATE SCHEMA public");
  } finally {
    await client.end();
  }
};

const migrate = async (): Promise<void> => {
  await runner({
    databaseUrl: testUrl.toString(),
    dir: path.resolve(__dirname, "../../migrations"),
    direction: "up",
    count: Infinity,
    migrationsTable: "pgmigrations",
    log: () => undefined,
    noLock: true,
  });
};

export default async function globalSetup(): Promise<void> {
  await ensureDatabase();
  await resetSchema();
  await migrate();

  // eslint-disable-next-line no-console
  console.log(`[tests] database "${databaseName}" is migrated and empty`);
}
