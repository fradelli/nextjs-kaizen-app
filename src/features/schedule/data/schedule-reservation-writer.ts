import "server-only";
import {
  ScheduleMutationError,
  type ScheduleCommandOf,
  type ScheduleSaved,
} from "../application/schedule-command";
import { plannedEnd, reservationPreview } from "../domain/reservation-preview";
import { isQuarterHour } from "../domain/schedule-time";
import { readLinkedItems, receivingBlock, touchBlocks } from "./schedule-activity-links";
import { createActivity } from "./schedule-activity-writer";
import { recordReservationRows } from "./schedule-history";
import {
  activeActivity,
  activeList,
  activeReservation,
  activeTodo,
  AffectedDates,
  ensure,
  ensureInterval,
  ensureRevision,
  listColor,
  type WriteContext,
} from "./schedule-write.utils";

export async function reserveInNewBlock(
  context: WriteContext,
  command: ScheduleCommandOf<"reserve_new">,
): Promise<ScheduleSaved> {
  const todo = await activeTodo(context, command.todoId);
  ensureRevision(todo, command.expectedRevision);
  const list = await activeList(context, todo.listId);
  const start = new Date(command.startsAt);
  ensure(isQuarterHour(start), "invalid_interval");
  const block = await createActivity(context, {
    operationId: command.operationId,
    kind: "create_activity",
    title: list.name,
    startsAt: start.toISOString(),
    endsAt: plannedEnd(start, todo.estimatedMinutes).toISOString(),
  });
  return reserve(context, {
    operationId: command.operationId,
    kind: "reserve",
    todoId: todo.id,
    expectedRevision: todo.revision,
    parentActivityId: block.id,
    expectedParentRevision: block.revision,
    startsAt: start.toISOString(),
  });
}

export async function reserve(
  context: WriteContext,
  command: ScheduleCommandOf<"reserve">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId } = context;
  const todo = await activeTodo(context, command.todoId);
  ensureRevision(todo, command.expectedRevision);
  const block = await activeActivity(context, command.parentActivityId);
  ensureRevision(block, command.expectedParentRevision);
  const startsAt = new Date(command.startsAt);
  ensure(block.startsAt && block.endsAt && isQuarterHour(startsAt), "invalid_interval");
  ensure(!block.parentActivityId, "nested_move_requires_review");
  ensure(startsAt >= block.startsAt && startsAt < block.endsAt, "outside_parent");
  const { reservations, activities } = await readLinkedItems(context, block.id);
  const preview = reservationPreview(
    startsAt,
    todo.estimatedMinutes,
    block.startsAt,
    block.endsAt,
    [...reservations, ...activities].flatMap((row) =>
      row.startsAt && row.endsAt ? [{ start: row.startsAt, end: row.endsAt }] : [],
    ),
  );
  if (preview.error) throw new ScheduleMutationError("invalid", preview.error);
  const placement = await tx.todoPlacementVersion.findFirstOrThrow({
    where: { workspaceId, todoId: todo.id },
    orderBy: { effectiveFrom: "desc" },
  });
  const row = await tx.todoReservation.create({
    data: {
      workspaceId,
      todoId: todo.id,
      placementVersionId: placement.id,
      parentActivityId: block.id,
      startsAt,
      endsAt: preview.end,
      colorKey: block.tag?.colorKey ?? null,
    },
  });
  await recordReservationRows(tx, workspaceId, [row]);
  const affected = new AffectedDates();
  await touchBlocks(context, [block.id], affected);
  affected.addInterval(row);
  return affected.saved(row);
}

/**
 * Moves or resizes one reservation by its identity. Its task, its checkbox, its block, and the other
 * reservations of the task keep their data; the blocks it leaves and enters get a new revision.
 */
export async function placeReservation(
  context: WriteContext,
  command: ScheduleCommandOf<"place_reservation">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId } = context;
  const row = await activeReservation(context, command.reservationId);
  ensureRevision(row, command.expectedRevision);
  const startsAt = new Date(command.startsAt);
  const endsAt = new Date(command.endsAt);
  ensureInterval(startsAt, endsAt);
  const block = command.parent
    ? await receivingBlock(context, row.id, command.parent, startsAt, endsAt)
    : null;
  const parentActivityId = block?.id ?? null;
  const updated = await tx.todoReservation.update({
    where: { workspaceId_id: { workspaceId, id: row.id } },
    data: {
      startsAt,
      endsAt,
      parentActivityId,
      colorKey: await placedColor(context, row, block),
      revision: { increment: 1 },
    },
  });
  await recordReservationRows(tx, workspaceId, [updated]);
  const affected = new AffectedDates();
  await touchBlocks(context, [row.parentActivityId, parentActivityId], affected);
  affected.addInterval(row);
  affected.addInterval(updated);
  return affected.saved(updated);
}

/** A task keeps its color in the same block, takes the one of a new block, or of its list alone. */
async function placedColor(
  context: WriteContext,
  row: { todoId: string; parentActivityId: string | null; colorKey: string | null },
  block: { id: string; tag: { colorKey: string } | null } | null,
) {
  if ((block?.id ?? null) === row.parentActivityId) return row.colorKey;
  return block ? (block.tag?.colorKey ?? null) : listColor(context, row.todoId);
}

export async function removeReservation(
  context: WriteContext,
  command: ScheduleCommandOf<"remove_reservation">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId, now } = context;
  const row = await activeReservation(context, command.reservationId);
  ensureRevision(row, command.expectedRevision);
  const removed = await tx.todoReservation.update({
    where: { workspaceId_id: { workspaceId, id: row.id } },
    data: { removedAt: now, parentActivityId: null, revision: { increment: 1 } },
  });
  await recordReservationRows(tx, workspaceId, [removed]);
  const affected = new AffectedDates();
  await touchBlocks(context, [row.parentActivityId], affected);
  affected.addInterval(row);
  return affected.saved(removed);
}
