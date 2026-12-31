import "server-only";
import { Client } from "pg";
import { BackupRestoreValidationError } from "../domain/backup-restore-validation.error";
import { runSanitizedCommand } from "./backup-restore-process.utils";

export async function deployRecoveryMigrations(
  repositoryRoot: string,
  connectionString: string,
): Promise<void> {
  await runSanitizedCommand(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    {
      cwd: repositoryRoot,
      environment: {
        ...process.env,
        APP_ENV: "local",
        DATABASE_URL: connectionString,
        DIRECT_URL: connectionString,
      },
      failureCode: "MIGRATION_FAILED",
    },
  );
}

/** The catalog has its own command and is not part of the plan import. */
export async function applyRecoveryCatalog(
  repositoryRoot: string,
  connectionString: string,
  commit: string,
): Promise<void> {
  await runSanitizedCommand(
    process.execPath,
    ["--import", "tsx", "scripts/seed-catalog.mjs", "--apply"],
    {
      cwd: repositoryRoot,
      environment: {
        ...process.env,
        APP_ENV: "local",
        APPLICATION_COMMIT: commit,
        DIRECT_URL: connectionString,
      },
      failureCode: "SOURCE_PREPARATION_FAILED",
    },
  );
}

export async function assertRecoveryMigrationsCurrent(
  repositoryRoot: string,
  connectionString: string,
): Promise<void> {
  await runSanitizedCommand(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "status"],
    {
      cwd: repositoryRoot,
      environment: {
        ...process.env,
        APP_ENV: "local",
        DATABASE_URL: connectionString,
        DIRECT_URL: connectionString,
      },
      failureCode: "VALIDATION_FAILED",
    },
  );
}

export async function assertRecoveryTargetEmpty(connectionString: string): Promise<void> {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    const result = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM pg_catalog.pg_tables WHERE schemaname = 'public'",
    );
    if (result.rows[0]?.count !== "0") throw new BackupRestoreValidationError("VALIDATION_FAILED");
  } catch (error) {
    if (error instanceof BackupRestoreValidationError) throw error;
    throw new BackupRestoreValidationError("VALIDATION_FAILED");
  } finally {
    await client.end().catch(() => undefined);
  }
}
