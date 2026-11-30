import "server-only";
import { civilDay } from "../domain/schedule-time";
import { getDatabaseClient } from "@/lib/db/client";
import { resolveFixedWorkspace } from "@/lib/security/workspace";
import { readScheduleRange } from "./read-schedule-range";

export function queryScheduleDay(date: string) {
  const { start, end } = civilDay(date);
  return readScheduleRange(getDatabaseClient(), resolveFixedWorkspace().workspaceId, start, end);
}
