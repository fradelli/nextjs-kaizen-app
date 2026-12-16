import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { ScheduleMutationError, type ScheduleSaved } from "../application/schedule-command";
import { isQuarterHour, intervalDates } from "../domain/schedule-time";

/** Everything a writer needs inside the serializable transaction of one command. */
export type WriteContext = {
  tx: Prisma.TransactionClient;
  workspaceId: string;
  now: Date;
};

export function ensure(condition: unknown, code: string): asserts condition {
  if (!condition) throw new ScheduleMutationError("invalid", code);
}

export function ensureRevision(row: { revision: number }, expected: number) {
  if (row.revision !== expected) throw new ScheduleMutationError("conflict", "revision_changed");
}

export function ensureInterval(start: Date, end: Date) {
  ensure(isQuarterHour(start) && isQuarterHour(end) && end > start, "invalid_interval");
}

function found<Row>(row: Row | null, code: string): Row {
  if (!row) throw new ScheduleMutationError("missing", code);
  return row;
}

export async function activeTodo({ tx, workspaceId }: WriteContext, id: string) {
  return found(
    await tx.todo.findFirst({ where: { workspaceId, id, archivedAt: null } }),
    "todo_missing",
  );
}

export async function activeList({ tx, workspaceId }: WriteContext, id: string) {
  return found(
    await tx.todoList.findFirst({ where: { workspaceId, id, archivedAt: null } }),
    "list_missing",
  );
}

export async function activeTag({ tx, workspaceId }: WriteContext, id: string) {
  return found(
    await tx.agendaTag.findFirst({ where: { workspaceId, id, archivedAt: null } }),
    "tag_missing",
  );
}

export async function activeReservation({ tx, workspaceId }: WriteContext, id: string) {
  return found(
    await tx.todoReservation.findFirst({ where: { workspaceId, id, removedAt: null } }),
    "reservation_missing",
  );
}

export async function activeActivity({ tx, workspaceId }: WriteContext, id: string) {
  return found(
    await tx.agendaActivity.findFirst({
      where: { workspaceId, id, removedAt: null },
      include: { tag: true },
    }),
    "activity_missing",
  );
}

/** Color of an independent reservation: the one of the list of its task. */
export async function listColor(context: WriteContext, todoId: string) {
  const todo = await activeTodo(context, todoId);
  return (await activeList(context, todo.listId)).colorKey;
}

export async function inboxList({ tx, workspaceId }: WriteContext) {
  return tx.todoList.upsert({
    where: { workspaceId_systemKey: { workspaceId, systemKey: "inbox" } },
    create: { workspaceId, systemKey: "inbox", name: "Inbox" },
    update: {},
  });
}

/** Civil dates whose calendar changes with the command. */
export class AffectedDates {
  private readonly dates = new Set<string>();

  addInterval({ startsAt, endsAt }: { startsAt: Date | null; endsAt: Date | null }) {
    if (startsAt && endsAt) this.addDates(intervalDates(startsAt, endsAt));
  }

  addDates(dates: readonly string[]) {
    dates.forEach((date) => this.dates.add(date));
  }

  addActivity(activity: {
    startsAt: Date | null;
    endsAt: Date | null;
    scheduledDate: Date | null;
  }) {
    this.addInterval(activity);
    if (activity.scheduledDate) this.dates.add(activity.scheduledDate.toISOString().slice(0, 10));
  }

  saved({ id, revision }: { id: string; revision: number }): ScheduleSaved {
    return { status: "saved", id, revision, affectedDates: [...this.dates].sort() };
  }
}
