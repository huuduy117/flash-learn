import pkg from "pg";
import dotenv from "dotenv";
import { logger } from "../logger";

dotenv.config();

const { Pool } = pkg;

const connectionString = process.env.DATABASE_URL;
const isLocal =
  connectionString?.includes("localhost") ||
  connectionString?.includes("127.0.0.1") ||
  connectionString?.includes("sslmode=disable");

if (!connectionString) {
  logger.error(
    "DATABASE_URL is not set. Add it to backend/.env (use the Supabase pooler host, not db.<ref>.supabase.co).",
  );
}

export const db = new Pool({
  connectionString,
  ssl: isLocal ? false : { rejectUnauthorized: false },
  max: 10,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
});

export const closeDb = async (): Promise<void> => {
  await db.end();
};

export const testConnection = async (): Promise<boolean> => {
  try {
    const client = await db.connect();
    client.release();
    logger.info("database_connected");
    return true;
  } catch (error) {
    logger.error({ err: error }, "database_connection_failed");
    return false;
  }
};
