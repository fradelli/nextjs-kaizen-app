import "server-only";
import type { ScheduleCommandOf, ScheduleSaved } from "../application/schedule-command";
import { recordActivityRows } from "./schedule-history";
import {
  ensureContainedItemsFit,
  ensureNoLinkedItems,
  parentAfterResize,
  receivingBlock,
  touchBlocks,
} from "./schedule-activity-links";
import {
  activeActivity,
  AffectedDates,
  ensure,
  ensureInterval,
  ensureRevision,
  type WriteContext,
} from "./schedule-write.utils";

/** Moves an activity with no items of its own, into a block or out of it. */
export async function placeActivity(
  context: WriteContext,
  command: ScheduleCommandOf<"place_activity">,
): Promise<ScheduleSaved> {
  const activity = await activeActivity(context, command.activityId);
  ensureRevision(activity, command.expectedRevision);
  ensure(activity.startsAt && activity.endsAt, "interval_required");
  const startsAt = new Date(command.startsAt);
  const endsAt = command.endsAt
    ? new Date(command.endsAt)
    : new Date(startsAt.getTime() + activity.endsAt.getTime() - activity.startsAt.getTime());
  ensureInterval(startsAt, endsAt);
  await ensureNoLinkedItems(context, [activity.id]);
  const block = command.parent
    ? await receivingBlock(context, activity.id, command.parent, startsAt, endsAt)
    : null;
  return saveInterval(context, activity, { startsAt, endsAt, parentActivityId: block?.id ?? null });
}

/** Changes either edge. Unlike a move, linked items keep their times and links. */
export async function resizeActivity(
  context: WriteContext,
  command: ScheduleCommandOf<"resize_activity">,
): Promise<ScheduleSaved> {
  const activity = await activeActivity(context, command.activityId);
  ensureRevision(activity, command.expectedRevision);
  ensure(activity.startsAt && activity.endsAt, "interval_required");
  const interval = { startsAt: new Date(command.startsAt), endsAt: new Date(command.endsAt) };
  ensureInterval(interval.startsAt, interval.endsAt);
  await ensureContainedItemsFit(context, activity, interval);
  return saveInterval(context, activity, {
    ...interval,
    parentActivityId: await parentAfterResize(context, activity, interval),
  });
}

async function saveInterval(
  context: WriteContext,
  activity: Awaited<ReturnType<typeof activeActivity>>,
  data: { startsAt: Date; endsAt: Date; parentActivityId: string | null },
) {
  const { tx, workspaceId } = context;
  const affected = new AffectedDates();
  const updated = await tx.agendaActivity.update({
    where: { workspaceId_id: { workspaceId, id: activity.id } },
    data: { ...data, revision: { increment: 1 } },
  });
  await recordActivityRows(tx, workspaceId, [updated]);
  await touchBlocks(context, [activity.parentActivityId, data.parentActivityId], affected);
  affected.addInterval(activity);
  affected.addInterval(data);
  return affected.saved(updated);
}
