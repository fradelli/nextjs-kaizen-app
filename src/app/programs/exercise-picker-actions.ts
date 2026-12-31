"use server";

import { headers } from "next/headers";

import {
  exercisePickerPreferencesChangeSchema,
  type ExercisePickerPreferences,
  type ExercisePickerPreferencesChange,
} from "@/features/training/application/exercise-picker-preferences";
import {
  changeTrainingPickerPreferences,
  readTrainingPickerPreferences,
} from "@/features/training/data/prisma-training-picker-preferences";
import { getDatabaseClient } from "@/lib/db/client";
import { assertSameOriginRequest } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

/** The recent, frequent, favorite exercises and equipment environments of the workspace. */
export async function readExercisePickerPreferences(): Promise<ExercisePickerPreferences> {
  assertSameOriginRequest(await headers());
  return readTrainingPickerPreferences(getDatabaseClient(), resolveFixedWorkspace().workspaceId);
}

/** The workspace comes from the server; the client only describes the change. */
export async function changeExercisePickerPreferences(
  change: ExercisePickerPreferencesChange,
): Promise<ExercisePickerPreferences> {
  assertSameOriginRequest(await headers());
  return changeTrainingPickerPreferences(
    getDatabaseClient(),
    resolveFixedWorkspace().workspaceId,
    exercisePickerPreferencesChangeSchema.parse(change),
  );
}
