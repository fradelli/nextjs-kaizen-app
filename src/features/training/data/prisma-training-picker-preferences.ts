import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  applyExercisePickerPreferencesChange,
  parseExercisePickerPreferences,
  type ExercisePickerPreferences,
  type ExercisePickerPreferencesChange,
} from "../application/exercise-picker-preferences";

export async function readTrainingPickerPreferences(
  client: PrismaClient,
  workspaceId: string,
): Promise<ExercisePickerPreferences> {
  const row = await client.trainingPickerPreferences.findUnique({ where: { workspaceId } });
  return parseExercisePickerPreferences(row?.value);
}

/** Reads, changes, and writes the preferences of a workspace in one serializable transaction. */
export async function changeTrainingPickerPreferences(
  client: PrismaClient,
  workspaceId: string,
  change: ExercisePickerPreferencesChange,
): Promise<ExercisePickerPreferences> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await client.$transaction(
        async (transaction) => {
          const row = await transaction.trainingPickerPreferences.findUnique({
            where: { workspaceId },
          });
          const next = applyExercisePickerPreferencesChange(
            parseExercisePickerPreferences(row?.value),
            change,
          );
          const value = next as unknown as Prisma.InputJsonValue;
          await transaction.trainingPickerPreferences.upsert({
            where: { workspaceId },
            create: { workspaceId, value },
            update: { value },
          });
          return next;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      // A concurrent change of the same workspace: read again and apply on top of it.
      const conflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
      if (!conflict || attempt >= 2) throw error;
    }
  }
}
