import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@127.0.0.1:5432/simagang";
  const schemaPath = path.resolve(process.cwd(), "backend", "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");

  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await pool.query(sql);
    const { rows } = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    );
    console.log(`Migrasi selesai. Jumlah tabel public: ${rows.length}`);
    console.log(rows.map((r) => ` - ${r.table_name}`).join("\n"));
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Migrasi gagal:", err);
  process.exit(1);
});
