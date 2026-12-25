import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { readRecoverySnapshot } from "@/features/backup-restore-validation/data/read-recovery-snapshot";
import { assertRecoverySnapshotsMatch } from "@/features/backup-restore-validation/domain/backup-restore-snapshot.rules";
import { getTestDatabaseConfiguration } from "@/lib/db/test-database-configuration.utils";
import { withImportDatabase } from "./fixtures/import-database.fixture";

describe("recovery snapshot with PostgreSQL", () => {
  it("notices a changed value and a lost row in a table in use", () =>
    withImportDatabase(async (client, { schema }) => {
      const { directUrl } = getTestDatabaseConfiguration(process.env);
      const read = () => readRecoverySnapshot(directUrl, schema);
      const workspace = await client.workspace.create({ data: {} });
      const [activity] = await Promise.all(
        ["Corrida", "Natação"].map((name) =>
          client.trainingDayActivity.create({
            data: {
              workspaceId: workspace.id,
              civilDate: new Date("2026-09-15T00:00:00Z"),
              type: "sport_practice",
              name,
              sport: name,
              plannedStartMinute: 540,
              plannedEndMinute: 600,
            },
          }),
        ),
      );
      const source = await read();
      expect(source.training_day_activity).toMatchObject({ rows: 2 });
      expect(source.meal_execution).toMatchObject({ rows: 0 });
      expect(() => assertRecoverySnapshotsMatch(source, source)).not.toThrow();
      expect(await read()).toEqual(source);

      const where = { id: activity!.id };
      await client.trainingDayActivity.update({ where, data: { comment: "Alterado" } });
      const changed = await read();
      expect(changed.training_day_activity).toMatchObject({ rows: 2 });
      expect(() => assertRecoverySnapshotsMatch(source, changed)).toThrow(
        expect.objectContaining({ tables: ["training_day_activity"] }),
      );

      await client.trainingDayActivity.delete({ where });
      const lost = await read();
      expect(() => assertRecoverySnapshotsMatch(source, lost)).toThrow(
        expect.objectContaining({ tables: ["training_day_activity"] }),
      );
    }));

  it("compares every column, whatever the names of the columns are", () =>
    withImportDatabase(async (client, { schema }) => {
      const { directUrl } = getTestDatabaseConfiguration(process.env);
      await client.$executeRawUnsafe(
        `CREATE TABLE "${schema}".note (content text, source_row text, author text)`,
      );
      await client.$executeRawUnsafe(`INSERT INTO "${schema}".note VALUES (NULL, 'a', 'Ana')`);
      const source = await readRecoverySnapshot(directUrl, schema);
      await client.$executeRawUnsafe(`UPDATE "${schema}".note SET author = 'Bia'`);
      const changed = await readRecoverySnapshot(directUrl, schema);
      expect(changed.note!.digest).not.toBe(source.note!.digest);
    }));
});
