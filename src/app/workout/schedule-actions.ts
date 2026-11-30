"use server";

import { headers } from "next/headers";
import { z } from "zod";
import type { ScheduleResult } from "@/features/schedule/application/schedule-command";
import { executeScheduleCommand } from "@/features/schedule/data/execute-schedule-command";
import { readTodoLists, readTodos } from "@/features/schedule/data/read-todo-lists";
import { queryFixedWorkspaceTrainingDayPage } from "@/features/training/data/training-queries";
import { parseCivilDate } from "@/features/training/domain/training-day.rules";
import { getDatabaseClient } from "@/lib/db/client";
import { assertSameOriginRequest, InvalidRequestOriginError } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

const cachedDatesSchema = z.array(z.iso.date()).max(84);
const cursorSchema = z.uuid().nullable();

export async function mutateScheduleAction(
  input: unknown,
  cachedDates: string[],
): Promise<ScheduleResult> {
  try {
    assertSameOriginRequest(await headers());
  } catch (error) {
    if (error instanceof InvalidRequestOriginError)
      return { status: "invalid", code: "invalid_origin" };
    throw error;
  }
  return executeScheduleCommand(
    getDatabaseClient(),
    resolveFixedWorkspace().workspaceId,
    input,
    cachedDatesSchema.parse(cachedDates),
  );
}

export async function loadTodoLists(after: string | null) {
  const { workspaceId } = resolveFixedWorkspace();
  return readTodoLists(getDatabaseClient(), workspaceId, cursorSchema.parse(after));
}

export async function loadTodos(listId: string, after: string | null) {
  const { workspaceId } = resolveFixedWorkspace();
  return readTodos(
    getDatabaseClient(),
    workspaceId,
    z.uuid().parse(listId),
    cursorSchema.parse(after),
  );
}

export async function loadCalendarTrainingDay(civilDate: string) {
  const result = await queryFixedWorkspaceTrainingDayPage(parseCivilDate(civilDate));
  return result.status === "ready" ? result.day : null;
}
