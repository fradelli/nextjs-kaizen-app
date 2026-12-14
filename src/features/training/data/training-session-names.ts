import type { Prisma } from "@/generated/prisma/client";

/** Workout names a person gave, by plan and workout; a workout without one keeps its imported name. */
export type TrainingSessionNames = ReadonlyMap<string, string>;

type NamedSession = Readonly<{ sessionId: string; name: string }>;

const noNames: TrainingSessionNames = new Map();

function key(planId: string, sessionId: string): string {
  return `${planId}\u0000${sessionId}`;
}

/** Every workout name of the workspace: few rows, read once per request. */
export async function readTrainingSessionNames(
  client: Pick<Prisma.TransactionClient, "trainingSessionName">,
  workspaceId: string | undefined,
): Promise<TrainingSessionNames> {
  if (!workspaceId) return noNames;
  const rows = await client.trainingSessionName.findMany({
    where: { workspaceId },
    select: { planId: true, sessionId: true, name: true },
  });
  return new Map(rows.map((row) => [key(row.planId, row.sessionId), row.name]));
}

/** The name the person gave to the workout, or `fallback`. */
export function trainingSessionName(
  names: TrainingSessionNames,
  planId: string,
  sessionId: string,
  fallback: string,
): string {
  return names.get(key(planId, sessionId)) ?? fallback;
}

/** The same session with the name the person gave it. */
export function withTrainingSessionName<Session extends NamedSession>(
  names: TrainingSessionNames,
  planId: string,
  session: Session,
): Session {
  const name = trainingSessionName(names, planId, session.sessionId, session.name);
  return name === session.name ? session : { ...session, name };
}

/** The same plan row with the names the person gave its workouts. */
export function withTrainingSessionNames<
  Plan extends Readonly<{
    planId: string;
    trainingSessionDefinition_plan: readonly NamedSession[];
  }>,
>(names: TrainingSessionNames, plan: Plan): Plan {
  if (names.size === 0) return plan;
  return {
    ...plan,
    trainingSessionDefinition_plan: plan.trainingSessionDefinition_plan.map((session) =>
      withTrainingSessionName(names, plan.planId, session),
    ),
  };
}
