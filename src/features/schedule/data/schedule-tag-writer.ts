import "server-only";
import type { ScheduleCommandOf, ScheduleSaved } from "../application/schedule-command";
import { civilDate } from "../domain/schedule-time";
import {
  activeTag,
  AffectedDates,
  ensure,
  ensureRevision,
  type WriteContext,
} from "./schedule-write.utils";

const systemTags = [
  { name: "Treino", colorKey: "green", systemKey: "training" },
  { name: "Alimentação", colorKey: "orange", systemKey: "nutrition" },
];

export async function ensureSystemTags({ tx, workspaceId }: WriteContext) {
  await tx.agendaTag.createMany({
    data: systemTags.map((tag) => ({ workspaceId, ...tag })),
    skipDuplicates: true,
  });
}

export async function createTag(
  { tx, workspaceId }: WriteContext,
  command: ScheduleCommandOf<"create_tag">,
): Promise<ScheduleSaved> {
  const tag = await tx.agendaTag.create({
    data: { workspaceId, name: command.name, colorKey: command.colorKey },
  });
  return new AffectedDates().saved(tag);
}

export async function updateTag(
  context: WriteContext,
  command: ScheduleCommandOf<"update_tag">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId, now } = context;
  const affected = new AffectedDates();
  const tag = await activeTag(context, command.tagId);
  ensureRevision(tag, command.expectedRevision);
  ensure(!tag.systemKey || command.name === tag.name, "immutable_tag");
  const row = await tx.agendaTag.update({
    where: { workspaceId_id: { workspaceId, id: tag.id } },
    data: { name: command.name, colorKey: command.colorKey, revision: { increment: 1 } },
  });
  const activities = await tx.agendaActivity.updateManyAndReturn({
    where: {
      workspaceId,
      tagId: tag.id,
      removedAt: null,
      OR: [{ startsAt: { gte: now } }, { scheduledDate: { gte: new Date(civilDate(now)) } }],
    },
    data: { colorKey: command.colorKey, revision: { increment: 1 } },
  });
  activities.forEach((activity) => affected.addActivity(activity));
  const reservations = await tx.todoReservation.updateManyAndReturn({
    where: {
      workspaceId,
      parentActivityId: { in: activities.map((activity) => activity.id) },
      removedAt: null,
      startsAt: { gte: now },
    },
    data: { colorKey: command.colorKey, revision: { increment: 1 } },
  });
  reservations.forEach((reservation) => affected.addInterval(reservation));
  return affected.saved(row);
}
