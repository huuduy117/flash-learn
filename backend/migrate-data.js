#!/usr/bin/env node
/**
 * Migration script: Copy data from Supabase PostgreSQL to Laragon local database.
 *
 * Usage:
 *   1. Set environment variables (copy .env.example to .env and fill in values)
 *   2. Run: node migrate-data.js
 *
 * This script:
 *  - Connects to source (Supabase) database
 *  - Connects to destination (Laragon local) database
 *  - Copies all data table by table (users -> decks -> cards -> study_sessions)
 *  - Preserves relationships via foreign keys
 */

require("dotenv").config();

const { Pool } = require("pg");

const SOURCE_DB_URL = process.env.SOURCE_DATABASE_URL; // Supabase URL
const DEST_DB_URL = process.env.DEST_DATABASE_URL;     // Laragon local URL

if (!SOURCE_DB_URL || !DEST_DB_URL) {
  console.error("❌ Missing SOURCE_DATABASE_URL or DEST_DATABASE_URL in .env");
  process.exit(1);
}

const sourcePool = new Pool({ connectionString: SOURCE_DB_URL, ssl: { rejectUnauthorized: false } });
const destPool = new Pool({ connectionString: DEST_DB_URL, ssl: { rejectUnauthorized: false } });

const TABLES = ["users", "decks", "cards", "study_sessions"];

async function migrate() {
  let sourceClient, destClient;

  try {
    sourceClient = await sourcePool.connect();
    destClient = await destPool.connect();

    // Disable foreign key checks on destination (PostgreSQL: session_replication_role)
    await destClient.query("SET session_replication_role = 'replica';");

    for (const table of TABLES) {
      // Fetch all rows from source
      const { rows } = await sourceClient.query(`SELECT * FROM ${table} ORDER BY id`);
      if (rows.length === 0) {
        console.log(`⏭️  ${table}: no rows to migrate`);
        continue;
      }

      // Clear existing data in destination
      await destClient.query(`TRUNCATE ${table} RESTART IDENTITY CASCADE;`);

      // Insert rows into destination
      const columns = Object.keys(rows[0]);
      const placeholders = columns.map((_, i) => `$${i + 1}`).join(", ");
      const columnList = columns.join(", ");
      const insertSql = `INSERT INTO ${table} (${columnList}) VALUES (${placeholders})`;

      for (const row of rows) {
        const values = columns.map((col) => row[col] ?? null);
        await destClient.query(insertSql, values);
      }

      console.log(`✅ ${table}: migrated ${rows.length} rows`);
    }

    // Re-enable foreign key checks
    await destClient.query("SET session_replication_role = 'origin';");

    console.log("\n🎉 Migration completed successfully!");
  } catch (error) {
    console.error("❌ Migration failed:", error.message);
    process.exit(1);
  } finally {
    sourceClient?.release();
    destClient?.release();
    await sourcePool.end();
    await destPool.end();
  }
}

migrate();
