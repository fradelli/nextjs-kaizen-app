import "server-only";
import { Client } from "pg";
import type { RecoverySnapshot } from "../domain/backup-restore-validation.types";

/**
 * Reads every table the database has instead of a list kept by hand, so a new table is always
 * compared. The digest covers all columns and does not depend on the physical order of the rows.
 */
export async function readRecoverySnapshot(
  connectionString: string,
  schema = "public",
): Promise<RecoverySnapshot> {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    // Timestamps become text in the session time zone, which must be the same on both sides.
    await client.query("SET TIME ZONE 'UTC'");
    const tables = await client.query<{ name: string }>(
      "SELECT tablename AS name FROM pg_catalog.pg_tables WHERE schemaname = $1 ORDER BY tablename",
      [schema],
    );
    const snapshot: Record<string, { rows: number; digest: string }> = {};
    for (const { name } of tables.rows) {
      const table = `${client.escapeIdentifier(schema)}.${client.escapeIdentifier(name)}`;
      // `source_row.*` always means every column; a bare alias could name a column instead.
      const content = await client.query<{ rows: number; digest: string }>(
        `SELECT count(*)::int AS rows,
                encode(sha256(coalesce(string_agg(hash, ''::bytea ORDER BY hash), ''::bytea)), 'hex') AS digest
         FROM (SELECT sha256(convert_to(ROW(source_row.*)::text, 'UTF8')) AS hash FROM ${table} AS source_row) AS hashes`,
      );
      snapshot[name] = content.rows[0]!;
    }
    return snapshot;
  } finally {
    await client.end().catch(() => undefined);
  }
}
