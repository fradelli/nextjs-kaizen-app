"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { startTrainingWorkout } from "@/features/training/application/start-training-workout";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import type { TrainingWorkoutStartState } from "@/features/training/ui/training-action.types";
import { getDatabaseClient } from "@/lib/db/client";
import { getServerEnvironment } from "@/lib/env/server";
import { assertSameOriginRequest, InvalidRequestOriginError } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

const startWorkoutSchema = z.object({
  sessionId: z.string().trim().min(1).max(120),
  preparationSessionId: z.preprocess(
    (value) =>
      value === "automatic" || value === undefined ? undefined : value === "none" ? null : value,
    z.string().trim().min(1).max(120).nullable().optional(),
  ),
  requestId: z.uuid(),
});

/** Start a workout of the active plan today; repeating the same request returns the same activity. */
export async function startTrainingWorkoutAction(
  _previous: TrainingWorkoutStartState,
  formData: FormData,
): Promise<TrainingWorkoutStartState> {
  try {
    assertSameOriginRequest(await headers());
  } catch (error) {
    if (error instanceof InvalidRequestOriginError) {
      return { status: "invalid", message: error.message };
    }
    throw error;
  }
  if (formData.has("workspaceId") || formData.has("workspace_id")) {
    return { status: "invalid", message: "O workspace é resolvido exclusivamente pelo servidor." };
  }
  const parsed = startWorkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      status: "invalid",
      message: "Revise os campos informados e tente novamente.",
      ...(issue?.path[0] ? { field: String(issue.path[0]) } : {}),
    };
  }
  const environment = getServerEnvironment().APP_ENV;
  const result = await startTrainingWorkout(
    {
      repository: new PrismaTrainingRepository(getDatabaseClient(), environment),
      resolveWorkspace: resolveFixedWorkspace,
    },
    { ...parsed.data, environment },
  );
  if (result.status === "started" && result.created) revalidatePath("/workout");
  return result;
}
