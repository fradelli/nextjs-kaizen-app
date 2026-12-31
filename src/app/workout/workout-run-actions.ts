"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import type { RunInput, RunResult } from "@/features/training/application/workout-run.types";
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
  kind: z.enum(["start", "pause", "resume", "discard", "edit"]),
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
