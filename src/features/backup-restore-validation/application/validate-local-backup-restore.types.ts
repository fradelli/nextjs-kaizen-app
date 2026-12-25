import type { BackupArtifact, RecoverySnapshot } from "../domain/backup-restore-validation.types";

export type LocalBackupRestoreValidationDependencies = Readonly<{
  startEnvironment(): Promise<void>;
  prepareSource(): Promise<{ commit: string }>;
  assertSourceIntegrity(commit: string): Promise<void>;
  readSourceSnapshot(): Promise<RecoverySnapshot>;
  createBackup(): Promise<BackupArtifact>;
  assertRestoreTargetEmpty(): Promise<void>;
  restoreBackup(artifact: BackupArtifact): Promise<void>;
  assertRestoredMigrationsCurrent(): Promise<void>;
  readRestoredSnapshot(): Promise<RecoverySnapshot>;
  assertRestoredIntegrity(commit: string): Promise<void>;
  readPostgresVersion(): Promise<string>;
  cleanup(): Promise<void>;
  now(): number;
}>;
