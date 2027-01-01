import type { PlanDomain, Prisma, PrismaClient } from "@/generated/prisma/client";

type ReadClient = PrismaClient | Prisma.TransactionClient;
type PlansOfWorkspace = Readonly<{ workspaceId: string; domain: PlanDomain }>;

/** The place the person gave to each program; a program never ordered is not there. */
export async function readPlanPositions(
  client: ReadClient,
  { workspaceId, domain }: PlansOfWorkspace,
): Promise<ReadonlyMap<string, number>> {
  const rows = await client.planPosition.findMany({ where: { workspaceId, domain } });
  return new Map(rows.map((row) => [row.planId, row.position]));
}

/** Replaces the whole order. The caller sends only programs of the workspace. */
export async function savePlanPositions(
  transaction: Prisma.TransactionClient,
  { workspaceId, domain }: PlansOfWorkspace,
  planIds: readonly string[],
): Promise<void> {
  await transaction.planPosition.deleteMany({ where: { workspaceId, domain } });
  await transaction.planPosition.createMany({
    data: planIds.map((planId, position) => ({ workspaceId, domain, planId, position })),
  });
}
