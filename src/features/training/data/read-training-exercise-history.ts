import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { hasPerformedTrainingSetMeasures } from "../domain/training-set-execution.rules";
import {
  parseDirectionValues,
  parseNormalizedTrainingDose,
  toCivilDateDatabaseValue,
} from "../domain/training-day.rules";
import type { CivilDate, TrainingExerciseHistory } from "../domain/training-day.types";

/**
 * Main sets of completed activities of the workspace for these exercises, newest first.
 * With `upToCivilDate`, only activities on or before that day.
 */
export async function readTrainingExerciseHistory(
  client: Prisma.TransactionClient,
  input: Readonly<{
    workspaceId: string;
    exerciseIds: readonly string[];
    upToCivilDate?: CivilDate;
  }>,
): Promise<TrainingExerciseHistory[]> {
  if (input.exerciseIds.length === 0) return [];
  const prior = await client.trainingActivityExerciseExecution.findMany({
    where: {
      workspaceId: input.workspaceId,
      prescription: { exercise: { exerciseId: { in: [...input.exerciseIds] } } },
      role: "main",
      activity: {
        workspaceId: input.workspaceId,
        deletedAt: null,
        status: "completed",
        ...(input.upToCivilDate
          ? { civilDate: { lte: toCivilDateDatabaseValue(input.upToCivilDate) } }
          : {}),
      },
    },
    orderBy: [{ activity: { civilDate: "desc" } }, { createdAt: "desc" }, { id: "desc" }],
    include: {
      sets: { orderBy: { setNumber: "asc" } },
      prescription: { include: { exercise: true } },
      activity: { select: { civilDate: true, startedAt: true } },
    },
  });
  const history = prior.map((item) => {
    const dose = parseNormalizedTrainingDose(item.prescription.normalizedDose);
    return {
      date: item.activity.civilDate.toISOString().slice(0, 10),
      activityId: item.activityId,
      startedAt: item.activity.startedAt?.toISOString() ?? null,
      exerciseId: item.prescription.exercise.exerciseId,
      unit: dose.unit,
      scope: dose.scope,
      loadApplicable: item.prescription.exercise.loadApplicable,
      sets: item.sets.map((set) => ({
        setNumber: set.setNumber,
        kind: set.kind as "work" | "warmup",
        confirmed: set.confirmed,
        status:
          (set.confirmed ??
          hasPerformedTrainingSetMeasures(
            {
              value: set.value,
              leftValue: set.leftValue,
              rightValue: set.rightValue,
              durationSeconds: set.durationSeconds,
              directionValues: parseDirectionValues(set.directionValues),
              loadKg: set.loadKg?.toString() ?? null,
            },
            dose,
          ))
            ? ("completed" as const)
            : ("skipped" as const),
        value: set.value,
        leftValue: set.leftValue,
        rightValue: set.rightValue,
        durationSeconds: set.durationSeconds,
        directionValues: parseDirectionValues(set.directionValues),
        loadKg: set.loadKg?.toString() ?? null,
        revision: set.revision,
      })),
    };
  });
  history.sort((a, b) =>
    (b.startedAt ?? `${b.date}T00:00:00.000Z`).localeCompare(
      a.startedAt ?? `${a.date}T00:00:00.000Z`,
    ),
  );
  return history;
}
