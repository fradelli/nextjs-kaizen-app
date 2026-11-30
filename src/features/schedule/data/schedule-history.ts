import "server-only";
import type { Prisma } from "@/generated/prisma/client";

type RevisionRow = { id: string; revision: number };
function snapshots(workspaceId: string, rows: readonly RevisionRow[]) {
  return rows.map((row) => ({
    workspaceId,
    entityId: row.id,
    revision: row.revision,
    snapshot: JSON.parse(JSON.stringify(row)),
  }));
}
export async function recordTodoRows(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  rows: readonly Prisma.TodoGetPayload<object>[],
) {
  if (rows.length) await tx.todoRevision.createMany({ data: snapshots(workspaceId, rows) });
}
export async function recordReservationRows(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  rows: readonly Prisma.TodoReservationGetPayload<object>[],
) {
  if (rows.length)
    await tx.todoReservationRevision.createMany({ data: snapshots(workspaceId, rows) });
}
export async function recordActivityRows(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  rows: readonly Prisma.AgendaActivityGetPayload<object>[],
) {
  if (rows.length)
    await tx.agendaActivityRevision.createMany({ data: snapshots(workspaceId, rows) });
}
