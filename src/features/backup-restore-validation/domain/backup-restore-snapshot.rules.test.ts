import { describe, expect, it } from "vitest";
import type { RecoverySnapshot } from "./backup-restore-validation.types";
import {
  assertRecoverySnapshotsMatch,
  assertRecoverySourceFillsEveryTable,
} from "./backup-restore-snapshot.rules";

const snapshot: RecoverySnapshot = {
  agenda_activity: { rows: 2, digest: "a" },
  training_day_activity: { rows: 1, digest: "b" },
};

function failure(run: () => void): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("comparação da recuperação", () => {
  it("aceita snapshots idênticos em qualquer ordem", () => {
    const reordered = Object.fromEntries(Object.entries(snapshot).reverse());
    expect(() => assertRecoverySnapshotsMatch(snapshot, reordered)).not.toThrow();
  });

  it.each<[string, RecoverySnapshot, string[]]>([
    [
      "linha perdida",
      { ...snapshot, agenda_activity: { rows: 1, digest: "c" } },
      ["agenda_activity"],
    ],
    [
      "valor alterado com a mesma contagem",
      { ...snapshot, training_day_activity: { rows: 1, digest: "c" } },
      ["training_day_activity"],
    ],
    ["tabela ausente", { agenda_activity: snapshot.agenda_activity! }, ["training_day_activity"]],
    ["tabela a mais", { ...snapshot, unexpected: { rows: 0, digest: "" } }, ["unexpected"]],
  ])("rejeita %s e nomeia somente a tabela", (_, restored, tables) => {
    expect(failure(() => assertRecoverySnapshotsMatch(snapshot, restored))).toMatchObject({
      code: "VALIDATION_FAILED",
      tables,
    });
  });
});

describe("cobertura da origem", () => {
  it("aceita a origem com linhas em todas as tabelas", () => {
    expect(() => assertRecoverySourceFillsEveryTable(snapshot)).not.toThrow();
  });

  it("rejeita tabelas vazias, cuja perda não seria percebida", () => {
    expect(
      failure(() =>
        assertRecoverySourceFillsEveryTable({
          ...snapshot,
          todo: { rows: 0, digest: "" },
          agenda_tag: { rows: 0, digest: "" },
        }),
      ),
    ).toMatchObject({ code: "SOURCE_PREPARATION_FAILED", tables: ["agenda_tag", "todo"] });
  });

  it("rejeita um banco sem tabelas", () => {
    expect(failure(() => assertRecoverySourceFillsEveryTable({}))).toMatchObject({
      code: "SOURCE_PREPARATION_FAILED",
    });
  });
});
