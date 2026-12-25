import type { BackupRestoreFailureCode } from "./backup-restore-validation.types";

export class BackupRestoreValidationError extends Error {
  /** `tables` names the tables that caused the failure; it never holds their content. */
  constructor(
    readonly code: BackupRestoreFailureCode,
    readonly tables: readonly string[] = [],
  ) {
    super(`Validação de backup e restauração falhou: ${code}.`);
    this.name = "BackupRestoreValidationError";
  }
}
