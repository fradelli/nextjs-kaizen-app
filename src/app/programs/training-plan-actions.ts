"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { z } from "zod";

import {
  deleteTrainingWorkout,
  linkTrainingWarmup,
} from "@/features/training/application/edit-training-plan-workouts";
import {
  activateTrainingPlan,
  deleteTrainingPlan,
  orderTrainingPlans,
  renameTrainingPlan,
  renameTrainingWorkout,
} from "@/features/training/application/manage-training-plans";
import { saveTrainingPlan } from "@/features/training/application/save-training-plan";
import type { TrainingPlanManagementResult } from "@/features/training/application/training-plan-management.types";
import type { SaveTrainingPlanResult } from "@/features/training/application/training-plan-composition.types";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import { getDatabaseClient } from "@/lib/db/client";
import { planOrderLimit } from "@/features/plans/domain/plan-order.rules";
import { assertSameOriginRequest, InvalidRequestOriginError } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

const planVersionSchema = z.object({ planVersionId: z.uuid() });
const orderSchema = z.strictObject({
  planIds: z.array(z.string().min(1).max(200)).max(planOrderLimit),
  activate: z.uuid().nullable(),
});
const optionalText = z.string().max(4000).nullable();
const setSchema = z.strictObject({
  id: z.string().max(200),
  kind: z.enum(["warmup", "work"]),
  targetMinimum: z.number(),
  targetMaximum: z.number(),
  loadKg: z.string().max(40).nullable(),
  restSeconds: z.number().nullable(),
  durationSeconds: z.number().nullable().optional(),
});
const exerciseSchema = z.strictObject({
  id: z.string().max(200),
  exerciseId: z.string().max(200),
  priority: optionalText,
  notes: optionalText,
  block: z
    .strictObject({ id: z.string().max(200), mode: z.enum(["single", "alternating"]) })
    .nullable(),
  sets: z.array(setSchema).max(50),
});
const workoutSchema = z.strictObject({
  id: z.string().max(200),
  role: z.enum(["main", "preparation"]),
  name: z.string().max(400),
  targetDurationMinutes: z.number(),
  shortDurationMinutes: z.number().nullable(),
  intensity: optionalText,
  notes: optionalText,
  preparationIds: z.array(z.string().max(200)).max(50),
  exercises: z.array(exerciseSchema).max(100),
});
// Generous bounds on the payload size; the domain applies the plan limits.
const saveSchema = z.strictObject({
  planId: z.string().max(200),
  expectedRevision: z.number().nullable(),
  idempotencyKey: z.string().max(100),
  composition: z.strictObject({
    name: z.string().max(400),
    workouts: z.array(workoutSchema).max(50),
  }),
  activity: z.strictObject({ activityId: z.uuid(), civilDate: z.iso.date() }).optional(),
});
const renameSchema = planVersionSchema.extend({ name: z.string().max(200) });
const renameWorkoutSchema = renameSchema.extend({ sessionId: z.string().min(1).max(200) });
const workoutSchemaOfPlan = planVersionSchema.extend({ sessionId: z.string().min(1).max(200) });
const linkWarmupSchema = workoutSchemaOfPlan.extend({ workoutId: z.string().min(1).max(200) });

/** Give every version of the plan the name the person typed. */
export async function renameTrainingPlanAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = renameSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid", field: "name" };
  const result = await renameTrainingPlan(managementDependencies(), parsed.data);
  if (result.status === "saved") revalidatePlans(parsed.data.planVersionId);
  return result;
}

/** Give the workout, in every version of the plan, the name the person typed. */
export async function renameTrainingWorkoutAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = renameWorkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid", field: "name" };
  const result = await renameTrainingWorkout(managementDependencies(), parsed.data);
  if (result.status === "saved") {
    revalidatePlans(parsed.data.planVersionId);
    // The schedule, workouts, and history show the workout name too.
    revalidatePath("/programs", "layout");
    revalidatePath("/workout", "layout");
  }
  return result;
}

/** Make the plan version the only active training plan of the workspace. */
export async function activateTrainingPlanAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = planVersionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid", field: "planVersionId" };
  const result = await activateTrainingPlan(managementDependencies(), parsed.data);
  if (result.status === "saved") {
    revalidatePlans(parsed.data.planVersionId);
    revalidatePath("/workout");
  }
  return result;
}

/** Save the order of the programs; the one left at the top can become the main one with it. */
export async function orderTrainingPlansAction(
  input: unknown,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(new FormData());
  if (rejected) return rejected;
  // The strict schema also refuses a workspace sent by the client.
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const result = await orderTrainingPlans(managementDependencies(), parsed.data);
  if (result.status === "saved") {
    revalidatePath("/programs", "layout");
    if (parsed.data.activate) {
      revalidatePath("/training");
      revalidatePath("/workout");
    }
  }
  return result;
}

/** Delete the plan; its versions stay for the history that refers to them. */
export async function deleteTrainingPlanAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = planVersionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid", field: "planVersionId" };
  const result = await deleteTrainingPlan(managementDependencies(), parsed.data);
  if (result.status === "saved") revalidatePlans(parsed.data.planVersionId);
  return result;
}

/** Delete a workout or a warm-up from a plan that is not active. */
export async function deleteTrainingWorkoutAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = workoutSchemaOfPlan.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid" };
  const result = await deleteTrainingWorkout(compositionDependencies(), {
    ...parsed.data,
    idempotencyKey: randomUUID(),
  });
  if (result.status === "saved") revalidatePlans(parsed.data.planVersionId);
  return result;
}

/** Suggest a warm-up before a main workout of a plan that is not active. */
export async function linkTrainingWarmupAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = linkWarmupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid" };
  const result = await linkTrainingWarmup(compositionDependencies(), {
    ...parsed.data,
    idempotencyKey: randomUUID(),
  });
  if (result.status === "saved") revalidatePlans(parsed.data.planVersionId);
  return result;
}

/**
 * Create a plan, or save the whole composition of one, in one transaction. Repeating the call
 * with the same idempotency key returns the first result.
 */
export async function createTrainingPlanAction(): Promise<string | null> {
  assertSameOriginRequest(await headers());
  const { workspaceId } = resolveFixedWorkspace();
  const t = await getTranslations("plans");
  const repo = new PrismaTrainingPlanCompositionRepository(getDatabaseClient());
  const result = await repo.createEmptyProgram(workspaceId, (number) =>
    t("defaultProgram", { number: String(number) }),
  );
  if (result.status !== "saved") return null;
  revalidatePlans(result.planVersionId);
  return result.planId;
}
export async function saveTrainingPlanAction(input: unknown): Promise<SaveTrainingPlanResult> {
  try {
    assertSameOriginRequest(await headers());
  } catch (error) {
    if (error instanceof InvalidRequestOriginError) return invalidSave("origin");
    throw error;
  }
  const parsed = saveSchema.safeParse(input);
  // The strict schema also refuses a workspace sent by the client.
  if (!parsed.success) return invalidSave("payload");
  const result = await saveTrainingPlan(compositionDependencies(), parsed.data);
  if (result.status === "saved") {
    revalidatePlans(result.planVersionId);
    // The workouts that have not started follow the saved program.
    revalidatePath("/workout", "layout");
  }
  return result;
}

function invalidSave(field: string): SaveTrainingPlanResult {
  return { status: "invalid", issues: [{ itemId: null, field, code: "invalid" }] };
}

async function rejectUntrustedRequest(
  formData: FormData,
): Promise<TrainingPlanManagementResult | null> {
  try {
    assertSameOriginRequest(await headers());
  } catch (error) {
    if (error instanceof InvalidRequestOriginError) return { status: "invalid" };
    throw error;
  }
  // The workspace is resolved only on the server.
  if (formData.has("workspaceId") || formData.has("workspace_id")) return { status: "invalid" };
  return null;
}

function managementDependencies() {
  return {
    repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  };
}

function compositionDependencies() {
  return {
    repository: new PrismaTrainingPlanCompositionRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  };
}

function revalidatePlans(planVersionId: string): void {
  revalidatePath("/programs");
  revalidatePath(`/programs/${planVersionId}`);
  revalidatePath("/training");
}
