import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  scheduleCommandSchema,
  scheduleCommandTarget,
  type ScheduleResult,
} from "../application/schedule-command";
import { PrismaScheduleRepository } from "./prisma-schedule-repository";
import { readScheduleMutationPatch } from "./read-schedule-mutation-patch";

/** Runs a command and reads what the page must replace, also when the page was out of date. */
export async function executeScheduleCommand(
  db: PrismaClient,
  workspaceId: string,
  input: unknown,
  cachedDates: readonly string[],
): Promise<ScheduleResult> {
  const parsed = scheduleCommandSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", code: "invalid_command" };
  const command = parsed.data;
  const outcome = await new PrismaScheduleRepository(db, workspaceId).execute(command);
  if (outcome.status === "invalid") return outcome;
  if (outcome.status === "saved") {
    const patch = await readScheduleMutationPatch(db, workspaceId, command, outcome, cachedDates);
    return { ...outcome, patch };
  }
  const id = scheduleCommandTarget(command);
  if (!id) return outcome;
  const stale = {
    id,
    affectedDates: [...cachedDates],
    affectedTodoIds: "todoId" in command ? [command.todoId] : [],
    affectedGroupIds: "listId" in command && command.listId ? [command.listId] : [],
  };
  const patch = await readScheduleMutationPatch(db, workspaceId, command, stale, cachedDates, {
    refreshCalendar: true,
  });
  return { ...outcome, patch };
}
