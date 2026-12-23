/**
 * Backup key Supabase tables to JSON files.
 * Usage (PowerShell):
 *   node scripts/backup-supabase.mjs
 *
 * Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local (or env).
 * Does NOT print secrets. Output goes to backups/<timestamp>/.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    const value = m[2];
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(path.resolve(".env.local"));

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const TABLES = [
  "companies",
  "users",
  "areas",
  "service_plans",
  "customers",
  "bills",
  "payments",
  "messages",
  "schedules",
  "complaints",
  "audit_logs",
  "vehicles",
  "drivers",
  "schedule_assignments",
  "collection_events",
  "disposal_records",
  "customer_requests",
  "notification_settings",
  "notifications",
];

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = path.resolve("backups", stamp);
fs.mkdirSync(outDir, { recursive: true });

let hadError = false;
for (const table of TABLES) {
  const { data, error } = await supabase.from(table).select("*").limit(10000);
  if (error) {
    hadError = true;
    console.error(`[backup] ${table}: ${error.message}`);
    continue;
  }
  fs.writeFileSync(
    path.join(outDir, `${table}.json`),
    JSON.stringify(data ?? [], null, 2),
    "utf8"
  );
  console.log(`[backup] ${table}: ${(data ?? []).length} rows`);
}

const meta = {
  createdAt: new Date().toISOString(),
  tables: TABLES,
  note: "JSON export for operational backup. Use Supabase PITR/pg_dump for full point-in-time recovery.",
};
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(meta, null, 2), "utf8");

console.log(`[backup] output: ${outDir}`);
if (hadError) process.exit(2);
