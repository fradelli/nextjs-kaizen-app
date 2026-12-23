import type { ScheduleRange } from "../../../application/schedule-range";

/** Rows of the loaded days by identity and by the block they are linked to. */
export function indexSchedule({ activities, reservations }: ScheduleRange) {
  return {
    activities: byId(activities),
    reservations: byId(reservations),
    activitiesByBlock: byBlock(activities),
    reservationsByBlock: byBlock(reservations),
  };
}

export type ScheduleIndex = ReturnType<typeof indexSchedule>;

function byId<Row extends { id: string }>(rows: readonly Row[]) {
  return new Map(rows.map((row) => [row.id, row]));
}

function byBlock<Row extends { parentActivityId: string | null }>(rows: readonly Row[]) {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    if (!row.parentActivityId) continue;
    const group = groups.get(row.parentActivityId);
    if (group) group.push(row);
    else groups.set(row.parentActivityId, [row]);
  }
  return groups;
}
