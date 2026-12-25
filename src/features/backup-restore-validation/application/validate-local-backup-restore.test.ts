import { describe, expect, it, vi } from "vitest";
import { BackupRestoreValidationError } from "../domain/backup-restore-validation.error";
import type { RecoverySnapshot } from "../domain/backup-restore-validation.types";
import { validateLocalBackupRestore } from "./validate-local-backup-restore";
import type { LocalBackupRestoreValidationDependencies } from "./validate-local-backup-restore.types";

const snapshot: RecoverySnapshot = {
  agenda_activity: { rows: 2, digest: "a" },
  workspace: { rows: 1, digest: "b" },
};

function createDependencies(
  overrides: Partial<LocalBackupRestoreValidationDependencies> = {},
): LocalBackupRestoreValidationDependencies {
  const times = [0, 12, 20, 35];
  return {
    startEnvironment: vi.fn(async () => undefined),
    prepareSource: vi.fn(async () => ({ commit: "a".repeat(40) })),
    assertSourceIntegrity: vi.fn(async () => undefined),
    readSourceSnapshot: vi.fn(async () => snapshot),
    createBackup: vi.fn(async () => ({ path: "temporary", sizeBytes: 42, sha256: "b".repeat(64) })),
    assertRestoreTargetEmpty: vi.fn(async () => undefined),
    restoreBackup: vi.fn(async () => undefined),
    assertRestoredMigrationsCurrent: vi.fn(async () => undefined),
    readRestoredSnapshot: vi.fn(async () => structuredClone(snapshot)),
    assertRestoredIntegrity: vi.fn(async () => undefined),
    readPostgresVersion: vi.fn(async () => "postgres (PostgreSQL) 18.6"),
    cleanup: vi.fn(async () => undefined),
    now: vi.fn(() => times.shift() ?? 35),
    ...overrides,
  };
}

describe("validação local de backup e restauração", () => {
  it("orquestra a recuperação e retorna somente evidência sanitizada", async () => {
    await expect(validateLocalBackupRestore(createDependencies())).resolves.toMatchObject({
      result: "valid",
      backupDurationMs: 12,
      restoreDurationMs: 15,
      contentPreserved: true,
      tableRows: { agenda_activity: 2, workspace: 1 },
    });
  });

  it("não faz o backup de uma origem com tabela vazia", async () => {
    const createBackup = vi.fn();
    const dependencies = createDependencies({
      readSourceSnapshot: vi.fn(async () => ({ ...snapshot, todo: { rows: 0, digest: "" } })),
      createBackup,
    });
    await expect(validateLocalBackupRestore(dependencies)).rejects.toMatchObject({
      code: "SOURCE_PREPARATION_FAILED",
      tables: ["todo"],
    });
    expect(createBackup).not.toHaveBeenCalled();
  });

  it("falha quando uma tabela restaurada perde linhas", async () => {
    const dependencies = createDependencies({
      readRestoredSnapshot: vi.fn(async () => ({
        ...snapshot,
        agenda_activity: { rows: 1, digest: "c" },
      })),
      assertRestoredIntegrity: vi.fn(async () => {
        throw new BackupRestoreValidationError("VALIDATION_FAILED");
      }),
    });
    await expect(validateLocalBackupRestore(dependencies)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      tables: ["agenda_activity"],
    });
  });

  it("sempre limpa o ambiente após uma falha", async () => {
    const cleanup = vi.fn(async () => undefined);
    const dependencies = createDependencies({
      restoreBackup: vi.fn(async () => {
        throw new Error("falha sintética");
      }),
      cleanup,
    });
    await expect(validateLocalBackupRestore(dependencies)).rejects.toThrow("falha sintética");
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it("preserva a falha operacional quando a limpeza também falha", async () => {
    const dependencies = createDependencies({
      startEnvironment: vi.fn(async () => {
        throw new Error("docker indisponível");
      }),
      cleanup: vi.fn(async () => {
        throw new Error("limpeza indisponível");
      }),
    });
    await expect(validateLocalBackupRestore(dependencies)).rejects.toThrow("docker indisponível");
  });

  it("propaga uma falha de limpeza posterior à operação bem-sucedida", async () => {
    const dependencies = createDependencies({
      cleanup: vi.fn(async () => {
        throw new Error("limpeza indisponível");
      }),
    });
    await expect(validateLocalBackupRestore(dependencies)).rejects.toThrow("limpeza indisponível");
  });
});
