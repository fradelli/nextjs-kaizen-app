export type BackupRestoreFailureCode =
  | "CONFIGURATION_INVALID"
  | "DOCKER_UNAVAILABLE"
  | "MIGRATION_FAILED"
  | "SOURCE_PREPARATION_FAILED"
  | "BACKUP_FAILED"
  | "RESTORE_FAILED"
  | "VALIDATION_FAILED"
  | "CLEANUP_FAILED";

export type BackupRestoreDatabaseTarget = Readonly<{
  service: "database-backup-source" | "database-backup-restore";
  database: "kaizen_backup_source" | "kaizen_backup_restore";
  user: "kaizen_backup";
  port: number;
  connectionString: string;
}>;

export type BackupRestoreConfiguration = Readonly<{
  source: BackupRestoreDatabaseTarget;
  restore: BackupRestoreDatabaseTarget;
}>;

/** The content of one table: how many rows it has and a hash of all of them. */
export type RecoveryTableSnapshot = Readonly<{ rows: number; digest: string }>;

/** Every table of the database, by table name. */
export type RecoverySnapshot = Readonly<Record<string, RecoveryTableSnapshot>>;

export type BackupArtifact = Readonly<{
  path: string;
  sizeBytes: number;
  sha256: string;
}>;

export type BackupRestoreValidationReport = Readonly<{
  result: "valid";
  commit: string;
  postgresVersion: string;
  dumpFormat: "custom";
  dumpSizeBytes: number;
  dumpSha256: string;
  backupDurationMs: number;
  restoreDurationMs: number;
  tableRows: Readonly<Record<string, number>>;
  migrations: "current";
  persistedIntegrity: "valid";
  contentPreserved: true;
}>;
