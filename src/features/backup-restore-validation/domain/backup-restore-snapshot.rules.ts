import { BackupRestoreValidationError } from "./backup-restore-validation.error";
import type { RecoverySnapshot } from "./backup-restore-validation.types";

/** An empty table would hide the loss of its rows, so a new table must join the canary. */
export function assertRecoverySourceFillsEveryTable(source: RecoverySnapshot): void {
  const tables = Object.keys(source);
  const empty = tables.filter((table) => source[table]?.rows === 0).sort();
  if (tables.length === 0 || empty.length > 0)
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED", empty);
}

export function assertRecoverySnapshotsMatch(
  source: RecoverySnapshot,
  restored: RecoverySnapshot,
): void {
  const tables = new Set([...Object.keys(source), ...Object.keys(restored)]);
  const different = [...tables]
    .filter(
      (table) =>
        source[table]?.rows !== restored[table]?.rows ||
        source[table]?.digest !== restored[table]?.digest,
    )
    .sort();
  if (different.length > 0) throw new BackupRestoreValidationError("VALIDATION_FAILED", different);
}
