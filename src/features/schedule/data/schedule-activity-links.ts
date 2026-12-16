import "server-only";
import { contains } from "../domain/schedule-time";
import { recordActivityRows } from "./schedule-history";
import type { AffectedDates } from "./schedule-write.utils";
import { activeActivity, ensure, ensureRevision, type WriteContext } from "./schedule-write.utils";

type Interval = { startsAt: Date | null; endsAt: Date | null };

function linkedWhere({ workspaceId }: WriteContext, parentActivityId: string) {
  return { workspaceId, parentActivityId, removedAt: null };
}

/** Tasks and activities linked to a block, including those outside its interval. */
export async function readLinkedItems(context: WriteContext, blockId: string) {
  const where = linkedWhere(context, blockId);
  return {
    reservations: await context.tx.todoReservation.findMany({ where }),
    activities: await context.tx.agendaActivity.findMany({ where }),
  };
}

/** Links have one level, which also makes a cycle impossible. */
export async function ensureNoLinkedItems(context: WriteContext, activityIds: readonly string[]) {
  const where = {
    workspaceId: context.workspaceId,
    parentActivityId: { in: [...activityIds] },
    removedAt: null,
  };
  const linked =
    (await context.tx.todoReservation.count({ where })) +
    (await context.tx.agendaActivity.count({ where }));
  ensure(linked === 0, "nested_move_requires_review");
}

/** Items outside the block keep their link; an interval may not cut one that is inside. */
export async function ensureContainedItemsFit(
  context: WriteContext,
  block: Interval & { id: string },
  { startsAt, endsAt }: Interval,
) {
  if (!block.startsAt || !block.endsAt) return;
  const { reservations, activities } = await readLinkedItems(context, block.id);
  for (const item of [...reservations, ...activities]) {
    if (!item.startsAt || !item.endsAt) continue;
    if (!contains(block.startsAt, block.endsAt, item.startsAt, item.endsAt)) continue;
    ensure(
      startsAt && endsAt && contains(startsAt, endsAt, item.startsAt, item.endsAt),
      "occupied",
    );
  }
}

/** Neither a task nor an activity of the block may share time with the item placed in it. */
export async function ensureFreeInside(
  context: WriteContext,
  blockId: string,
  itemId: string,
  start: Date,
  end: Date,
) {
  const where = {
    ...linkedWhere(context, blockId),
    id: { not: itemId },
    startsAt: { lt: end },
    endsAt: { gt: start },
  };
  const occupied =
    (await context.tx.todoReservation.count({ where })) +
    (await context.tx.agendaActivity.count({ where }));
  ensure(occupied === 0, "occupied");
}

/** Block that receives a task or an activity, checked against the revision the page saw. */
export async function receivingBlock(
  context: WriteContext,
  itemId: string,
  parent: { activityId: string; expectedRevision: number },
  start: Date,
  end: Date,
) {
  const block = await activeActivity(context, parent.activityId);
  ensureRevision(block, parent.expectedRevision);
  ensure(block.id !== itemId && !block.parentActivityId, "nested_move_requires_review");
  ensure(
    block.startsAt && block.endsAt && contains(block.startsAt, block.endsAt, start, end),
    "outside_parent",
  );
  await ensureFreeInside(context, block.id, itemId, start, end);
  return block;
}

/** A linked activity that no longer fits its block becomes independent at its new time. */
export async function parentAfterResize(
  context: WriteContext,
  activity: { id: string; parentActivityId: string | null },
  { startsAt, endsAt }: Interval,
) {
  if (!activity.parentActivityId || !startsAt || !endsAt) return null;
  const block = await activeActivity(context, activity.parentActivityId);
  if (!block.startsAt || !block.endsAt || !contains(block.startsAt, block.endsAt, startsAt, endsAt))
    return null;
  await ensureFreeInside(context, block.id, activity.id, startsAt, endsAt);
  return block.id;
}

/** Every loaded day of a touched block needs its new revision, or its next change would conflict. */
export async function touchBlocks(
  context: WriteContext,
  ids: readonly (string | null)[],
  affected: AffectedDates,
) {
  const blockIds = new Set(ids.filter((id) => id !== null));
  if (blockIds.size === 0) return;
  const { tx, workspaceId } = context;
  const blocks = await tx.agendaActivity.updateManyAndReturn({
    // Sorted, so that concurrent commands lock the blocks in the same order.
    where: { workspaceId, id: { in: [...blockIds].sort() } },
    data: { revision: { increment: 1 } },
  });
  await recordActivityRows(tx, workspaceId, blocks);
  blocks.forEach((block) => affected.addInterval(block));
}
