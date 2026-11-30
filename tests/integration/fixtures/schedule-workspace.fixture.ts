import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type {
  ScheduleOutcome,
  ScheduleSaved,
} from "@/features/schedule/application/schedule-command";
import { PrismaScheduleRepository } from "@/features/schedule/data/prisma-schedule-repository";
import type { PrismaClient } from "@/generated/prisma/client";

export function saved(result: ScheduleOutcome): ScheduleSaved {
  expect(result.status).toBe("saved");
  if (result.status !== "saved") throw new Error(JSON.stringify(result));
  return result;
}

/** A list with one task, and a block from 09:00 to 12:00 of 2026-11-17. */
export async function setupSchedule(db: PrismaClient) {
  const workspace = await db.workspace.create({ data: {} });
  let now = new Date("2026-11-16T10:00:00Z");
  const repo = new PrismaScheduleRepository(db, workspace.id, () => now);
  const list = saved(
    await repo.execute({
      operationId: randomUUID(),
      kind: "create_list",
      name: "Trabalho",
      colorKey: "purple",
    }),
  );
  const task = saved(
    await repo.execute({
      operationId: randomUUID(),
      kind: "create_todo",
      listId: list.id,
      title: "Revisar PR",
      estimatedMinutes: null,
    }),
  );
  const parent = saved(
    await repo.execute({
      operationId: randomUUID(),
      kind: "create_activity",
      title: "Trabalho",
      startsAt: "2026-11-17T12:00:00Z",
      endsAt: "2026-11-17T15:00:00Z",
    }),
  );
  return {
    workspaceId: workspace.id,
    repo,
    task,
    parent,
    setNow: (date: string) => {
      now = new Date(date);
    },
  };
}
