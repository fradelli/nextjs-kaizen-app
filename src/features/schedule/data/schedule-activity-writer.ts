import "server-only";
import type { ScheduleCommandOf, ScheduleSaved } from "../application/schedule-command";
import { contains, isMove, isQuarterHour, type Interval } from "../domain/schedule-time";
import { recordActivityRows, recordReservationRows } from "./schedule-history";
import {
  ensureContainedItemsFit,
  ensureNoLinkedItems,
  parentAfterResize,
  readLinkedItems,
  touchBlocks,
} from "./schedule-activity-links";
import {
  activeActivity,
  AffectedDates,
  ensure,
  ensureInterval,
  ensureRevision,
  listColor,
  type WriteContext,
} from "./schedule-write.utils";

type Activity = Awaited<ReturnType<typeof activeActivity>>;
type TimedActivity = Activity & Interval;
type LinkedChange = { shift: number; removedAt: Date | null; blockId: string | null };

export async function createActivity(
  context: WriteContext,
  command: ScheduleCommandOf<"create_activity">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId } = context;
  const activity = await tx.agendaActivity.create({
    data: {
      workspaceId,
      title: command.title,
      ...readTimes(command),
      ...(await readTag(context, command.tagId)),
    },
  });
  await recordActivityRows(tx, workspaceId, [activity]);
  const affected = new AffectedDates();
  affected.addActivity(activity);
  return affected.saved(activity);
}

export async function updateActivity(
  context: WriteContext,
  command: ScheduleCommandOf<"update_activity">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId } = context;
  const activity = await activeActivity(context, command.activityId);
  ensureRevision(activity, command.expectedRevision);
  const times = readTimes(command);
  const tag = await readTag(context, command.tagId);
  const affected = new AffectedDates();
  affected.addActivity(activity);
  if (isTimed(activity) && isTimed(times) && isMove(activity, times)) {
    await moveLinkedItems(context, activity, times, command.policy, affected);
  } else {
    await ensureContainedItemsFit(context, activity, times);
  }
  const updated = await tx.agendaActivity.update({
    where: { workspaceId_id: { workspaceId, id: activity.id } },
    data: {
      title: command.title,
      ...times,
      ...tag,
      parentActivityId: await parentAfterResize(context, activity, times),
      revision: { increment: 1 },
    },
  });
  await recordActivityRows(tx, workspaceId, [updated]);
  await touchBlocks(context, [activity.parentActivityId], affected);
  affected.addActivity(updated);
  return affected.saved(updated);
}

export async function moveActivity(
  context: WriteContext,
  command: ScheduleCommandOf<"move_activity">,
): Promise<ScheduleSaved> {
  const activity = await activeActivity(context, command.activityId);
  ensureRevision(activity, command.expectedRevision);
  ensure(isTimed(activity), "interval_required");
  const affected = new AffectedDates();
  const start = new Date(command.startsAt);
  return affected.saved(
    await moveWithLinkedItems(context, activity, start, command.policy, affected),
  );
}

export async function deleteActivity(
  context: WriteContext,
  command: ScheduleCommandOf<"delete_activity">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId, now } = context;
  const activity = await activeActivity(context, command.activityId);
  ensureRevision(activity, command.expectedRevision);
  const affected = new AffectedDates();
  affected.addActivity(activity);
  if (activity.scheduledDate) {
    const { reservations } = await readLinkedItems(context, activity.id);
    ensure(reservations.length === 0, "occupied");
  } else {
    ensure(isTimed(activity), "interval_required");
    await changeLinkedItems(context, activity, affected, {
      shift: 0,
      removedAt: command.policy === "remove" ? now : null,
      blockId: null,
    });
  }
  const removed = await tx.agendaActivity.update({
    where: { workspaceId_id: { workspaceId, id: activity.id } },
    data: { removedAt: now, revision: { increment: 1 } },
  });
  await recordActivityRows(tx, workspaceId, [removed]);
  await touchBlocks(context, [activity.parentActivityId], affected);
  return affected.saved(removed);
}

async function moveWithLinkedItems(
  context: WriteContext,
  activity: TimedActivity,
  start: Date,
  policy: "keep" | "shift",
  affected: AffectedDates,
) {
  const { tx, workspaceId } = context;
  ensure(isQuarterHour(start), "invalid_interval");
  const delta = start.getTime() - activity.startsAt.getTime();
  const moved = { startsAt: start, endsAt: shifted(activity.endsAt, delta) };
  affected.addInterval(activity);
  affected.addInterval(moved);
  await moveLinkedItems(context, activity, moved, policy, affected);
  const updated = await tx.agendaActivity.update({
    where: { workspaceId_id: { workspaceId, id: activity.id } },
    data: { ...moved, revision: { increment: 1 } },
  });
  await recordActivityRows(tx, workspaceId, [updated]);
  await touchBlocks(context, [activity.parentActivityId], affected);
  return updated;
}

/** Items shifted with their block have to fit its new duration; the ones that stay may leave it. */
async function moveLinkedItems(
  context: WriteContext,
  activity: TimedActivity,
  interval: Interval,
  policy: "keep" | "shift",
  affected: AffectedDates,
) {
  const shift = policy === "shift" ? +interval.startsAt - +activity.startsAt : 0;
  if (policy === "shift") {
    await ensureContainedItemsFit(context, activity, {
      startsAt: activity.startsAt,
      endsAt: shifted(interval.endsAt, -shift),
    });
  }
  await changeLinkedItems(context, { id: activity.id, ...interval }, affected, {
    shift,
    removedAt: null,
    blockId: activity.id,
  });
}

/** Applies the move or the deletion of a block to the tasks and activities linked to it. */
async function changeLinkedItems(
  context: WriteContext,
  block: Interval & { id: string },
  affected: AffectedDates,
  { shift, removedAt, blockId }: LinkedChange,
) {
  const { tx, workspaceId } = context;
  const { reservations, activities } = await readLinkedItems(context, block.id);
  // Deeper trees need an explicit recursive mutation before this entry point can handle them.
  await ensureNoLinkedItems(
    context,
    activities.map((row) => row.id),
  );
  for (const row of reservations) {
    const becomesIndependent = !blockId && !removedAt;
    const updated = await tx.todoReservation.update({
      where: { workspaceId_id: { workspaceId, id: row.id } },
      data: {
        startsAt: shifted(row.startsAt, shift),
        endsAt: shifted(row.endsAt, shift),
        parentActivityId: blockId,
        removedAt,
        colorKey: becomesIndependent ? await listColor(context, row.todoId) : row.colorKey,
        revision: { increment: 1 },
      },
    });
    await recordReservationRows(tx, workspaceId, [updated]);
    affected.addInterval(row);
    affected.addInterval(updated);
  }
  for (const row of activities) {
    ensure(row.startsAt && row.endsAt, "interval_required");
    const startsAt = shifted(row.startsAt, shift);
    const endsAt = shifted(row.endsAt, shift);
    const staysInside = contains(block.startsAt, block.endsAt, startsAt, endsAt);
    const updated = await tx.agendaActivity.update({
      where: { workspaceId_id: { workspaceId, id: row.id } },
      data: {
        startsAt,
        endsAt,
        parentActivityId: staysInside ? blockId : null,
        removedAt,
        revision: { increment: 1 },
      },
    });
    await recordActivityRows(tx, workspaceId, [updated]);
    affected.addInterval(row);
    affected.addInterval(updated);
  }
}

async function readTag({ tx, workspaceId }: WriteContext, tagId: string | null | undefined) {
  if (!tagId) return { tagId: null, colorKey: null };
  const tag = await tx.agendaTag.findFirst({ where: { workspaceId, id: tagId, archivedAt: null } });
  ensure(tag, "tag_missing");
  return { tagId: tag.id, colorKey: tag.colorKey };
}

/** An activity has either an interval or a date with no time. */
function readTimes(
  command: ScheduleCommandOf<"create_activity"> | ScheduleCommandOf<"update_activity">,
) {
  const startsAt = command.startsAt ? new Date(command.startsAt) : null;
  const endsAt = command.endsAt ? new Date(command.endsAt) : null;
  const scheduledDate = command.scheduledDate ? new Date(command.scheduledDate) : null;
  if (startsAt && endsAt && !scheduledDate) ensureInterval(startsAt, endsAt);
  else ensure(!startsAt && !endsAt && scheduledDate, "invalid_interval");
  return { startsAt, endsAt, scheduledDate };
}

function isTimed<Row extends { startsAt: Date | null; endsAt: Date | null }>(
  row: Row,
): row is Row & Interval {
  return row.startsAt !== null && row.endsAt !== null;
}

function shifted(date: Date, milliseconds: number) {
  return new Date(date.getTime() + milliseconds);
}
