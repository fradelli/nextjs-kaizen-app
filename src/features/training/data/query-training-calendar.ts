import "server-only";
import {
  readTrainingSessionNames,
  trainingSessionName,
  type TrainingSessionNames,
} from "./training-session-names";
import { Prisma } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db/client";
import { resolveFixedWorkspace } from "@/lib/security/workspace";
import { projectTrainingCalendarActivity } from "../application/project-training-calendar-activity";
import type {
  TrainingCalendarActivityDto,
  TrainingCalendarDayDto,
} from "../application/training-calendar-dto";
import {
  civilDates,
  civilWeekStart,
  daysPerWeek,
  maxCalendarDays,
  shiftCivilDate,
} from "../domain/training-calendar-range";
import {
  parseCivilDate,
  toCivilDateDatabaseValue,
  toCivilDateString,
} from "../domain/training-day.rules";
import {
  loadActiveTrainingPlanForSchedule,
  readScheduledTrainingDay,
} from "./ensure-scheduled-training-day";

type ScheduledDay = Awaited<ReturnType<typeof readScheduledTrainingDay>>;

export async function queryTrainingCalendar(civilDate: string, count: number, alignWeek: boolean) {
  const date = parseCivilDate(civilDate);
  if (!Number.isInteger(count) || count < 1 || count > maxCalendarDays)
    throw new RangeError("Invalid day count");
  const start = alignWeek && count === daysPerWeek ? civilWeekStart(date) : date;
  const { workspaceId } = resolveFixedWorkspace();
  const days = await getDatabaseClient().$transaction(
    async (tx) => {
      const plan = await loadActiveTrainingPlanForSchedule(tx, workspaceId);
      const names = await readTrainingSessionNames(tx, workspaceId);
      const where = {
        workspaceId,
        civilDate: {
          gte: toCivilDateDatabaseValue(start),
          lt: toCivilDateDatabaseValue(shiftCivilDate(start, count)),
        },
      };
      const persisted = await readPersistedActivities(tx, where);
      const assignments = await tx.dailyTrainingAssignment.findMany({
        where,
        select: { civilDate: true, kind: true, reason: true },
      });
      const result: TrainingCalendarDayDto[] = [];
      for (const day of civilDates(start, count)) {
        const isOfDay = (row: { civilDate: Date }) => toCivilDateString(row.civilDate) === day;
        const scheduled = await readScheduledTrainingDay(
          tx,
          { workspaceId, civilDate: day },
          new Date(),
          plan,
        );
        const assignment = assignments.find(isOfDay);
        result.push({
          state: "ready",
          civilDate: day,
          hasActivePlan: plan !== null,
          plannedRestReason:
            assignment?.kind === "rest"
              ? assignment.reason
              : (scheduled?.assignment.reason ?? null),
          activities: [
            ...persisted.filter(isOfDay).map((row) => projectPersisted(row, names)),
            ...projectScheduled(scheduled),
          ].sort(byPlannedStart),
        });
      }
      return result;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 15_000 },
  );
  return { startDate: start, days };
}

type PersistedActivity = Awaited<ReturnType<typeof readPersistedActivities>>[number];

function readPersistedActivities(
  tx: Prisma.TransactionClient,
  where: Pick<Prisma.TrainingDayActivityWhereInput, "workspaceId" | "civilDate">,
) {
  return tx.trainingDayActivity.findMany({
    where: { ...where, deletedAt: null, role: "primary" },
    select: {
      id: true,
      civilDate: true,
      type: true,
      name: true,
      plan: { select: { planId: true } },
      session: { select: { sessionId: true } },
      preparationSessionDefinitionId: true,
      status: true,
      revision: true,
      plannedStartMinute: true,
      plannedEndMinute: true,
      actualStartMinute: true,
      actualEndMinute: true,
      intervals: { select: { startedAt: true, endedAt: true }, orderBy: { startedAt: "asc" } },
    },
    orderBy: [{ plannedStartMinute: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

function projectPersisted(row: PersistedActivity, names: TrainingSessionNames) {
  const { plan, session, preparationSessionDefinitionId, ...activity } = row;
  return projectTrainingCalendarActivity({
    ...activity,
    hasSession: Boolean(session || preparationSessionDefinitionId),
    name:
      plan && session
        ? trainingSessionName(names, plan.planId, session.sessionId, activity.name)
        : activity.name,
    intervals: row.intervals.map((interval) => ({
      startedAt: interval.startedAt.toISOString(),
      endedAt: interval.endedAt?.toISOString() ?? null,
    })),
  });
}

/** Activities of the plan that nobody opened yet. */
function projectScheduled(scheduled: ScheduledDay) {
  return (scheduled?.activities ?? []).map((row) =>
    projectTrainingCalendarActivity({
      id: row.id,
      type: row.type,
      name: row.name,
      status: "scheduled",
      revision: 0,
      hasSession: Boolean(row.sessionDefinitionId || row.preparationSessionDefinitionId),
      plannedStartMinute: row.plannedStartMinute ?? null,
      plannedEndMinute: row.plannedEndMinute ?? null,
      actualStartMinute: null,
      actualEndMinute: null,
      intervals: [],
    }),
  );
}

function byPlannedStart(a: TrainingCalendarActivityDto, b: TrainingCalendarActivityDto) {
  const start = (activity: TrainingCalendarActivityDto) => activity.plannedStartTime ?? "24:00";
  return start(a).localeCompare(start(b)) || a.id.localeCompare(b.id);
}
