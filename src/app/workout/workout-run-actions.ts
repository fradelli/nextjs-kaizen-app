"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { startTrainingWorkout } from "@/features/training/application/start-training-workout";
import type {
  WorkoutActivityDto,
  WorkoutStartInput,
  WorkoutStartResult,
} from "@/features/training/application/workout-activity.types";
import type { RunInput, RunResult } from "@/features/training/application/workout-run.types";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import { queryWorkoutActivity } from "@/features/training/data/training-queries";
import { updateRun } from "@/features/training/data/workout-run-repository";
import { getDatabaseClient } from "@/lib/db/client";
import { assertSameOriginRequest } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

const text = z.string().max(4000).nullable();
const setSchema = z.strictObject({
  id: z.string().min(1).max(200),
  kind: z.enum(["warmup", "work"]),
  targetMinimum: z.number(),
  targetMaximum: z.number(),
  loadKg: z.string().max(40).nullable(),
  restSeconds: z.number().nullable(),
  durationSeconds: z.number().nullable().optional(),
});
const exerciseSchema = z.strictObject({
  id: z.string().min(1).max(200),
  exerciseId: z.string().min(1).max(200),
  priority: text,
  notes: text,
  block: z
    .strictObject({ id: z.string().max(200), mode: z.enum(["single", "alternating"]) })
    .nullable(),
  sets: z.array(setSchema).max(50),
});
const stepSchema = z.strictObject({
  next: z.array(exerciseSchema).max(100),
  change: z.strictObject({
    kind: z.string().min(1).max(40),
    exerciseId: z.string().min(1).max(200),
    setId: z.string().min(1).max(200).optional(),
  }),
});
const runSchema = z.strictObject({
  activityId: z.uuid(),
  civilDate: z.iso.date(),
  startedAt: z.iso.datetime({ offset: true }),
  kind: z.enum(["pause", "resume", "discard", "edit"]),
  revision: z.number().int().nonnegative().optional(),
  steps: z.array(stepSchema).min(1).max(200).optional(),
  scope: z.enum(["today", "future"]).optional(),
  includeDependencies: z.boolean().optional(),
});

/** One lifecycle step of the dedicated workout's server run. */
export async function updateWorkoutRun(input: RunInput): Promise<RunResult> {
  try {
    assertSameOriginRequest(await headers());
  } catch {
    return { status: "invalid" };
  }
  const parsed = runSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const data = parsed.data;
  if (data.kind === "edit" && (!data.steps || !data.scope || data.revision === undefined))
    return { status: "invalid" };
  const { workspaceId } = resolveFixedWorkspace();
  const result = await updateRun(getDatabaseClient(), workspaceId, data);
  if (result.status === "ok") {
    revalidatePath("/workout");
    if (data.scope === "future") revalidatePath("/programs");
  }
  return result;
}

const startSchema = z.strictObject({
  activityId: z.uuid(),
  civilDate: z.iso.date(),
  sessionId: z.string().trim().min(1).max(200),
  planRevision: z.number().int().nonnegative().nullable(),
  startedAt: z.iso.datetime({ offset: true }),
});

/** Record a workout the browser already started; sending it again returns the same workout. */
export async function startWorkoutAction(input: WorkoutStartInput): Promise<WorkoutStartResult> {
  const refused = { status: "invalid" as const, message: "Não foi possível iniciar este treino." };
  try {
    assertSameOriginRequest(await headers());
  } catch {
    return refused;
  }
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return refused;
  const result = await startTrainingWorkout(
    {
      repository: new PrismaTrainingRepository(getDatabaseClient()),
      resolveWorkspace: resolveFixedWorkspace,
    },
    parsed.data,
  );
  if (result.status !== "started") return result;
  revalidatePath("/workout");
  // The program cannot change while its workout runs.
  revalidatePath("/programs", "layout");
  const recorded = await queryWorkoutActivity(result);
  return { ...result, preparation: recorded?.activity.structured?.preparation ?? null };
}

const activitySchema = z.strictObject({ activityId: z.uuid(), civilDate: z.iso.date() });

/** The recorded workout, for a page whose address does not name it. */
export async function readWorkoutActivityAction(
  input: Readonly<{ activityId: string; civilDate: string }>,
): Promise<WorkoutActivityDto | null> {
  try {
    assertSameOriginRequest(await headers());
  } catch {
    return null;
  }
  const parsed = activitySchema.safeParse(input);
  return parsed.success ? queryWorkoutActivity(parsed.data) : null;
}
