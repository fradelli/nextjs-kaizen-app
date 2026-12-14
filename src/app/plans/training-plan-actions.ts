"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import {
  activateTrainingPlan,
  renameTrainingPlan,
  renameTrainingWorkout,
} from "@/features/training/application/manage-training-plans";
import type { TrainingPlanManagementResult } from "@/features/training/application/training-plan-management.types";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { getDatabaseClient } from "@/lib/db/client";
import { getServerEnvironment } from "@/lib/env/server";
import { assertSameOriginRequest, InvalidRequestOriginError } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

const planVersionSchema = z.object({ planVersionId: z.uuid() });
const renameSchema = planVersionSchema.extend({ name: z.string().max(200) });
const renameWorkoutSchema = renameSchema.extend({ sessionId: z.string().min(1).max(200) });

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
    revalidatePath("/plans", "layout");
    revalidatePath("/workout", "layout");
  }
  return result;
}

/** Make the plan version the only active training plan. */
export async function activateTrainingPlanAction(
  formData: FormData,
): Promise<TrainingPlanManagementResult> {
  const rejected = await rejectUntrustedRequest(formData);
  if (rejected) return rejected;
  const parsed = planVersionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid", field: "planVersionId" };
  const result = await activateTrainingPlan(managementDependencies(), {
    ...parsed.data,
    environment: getServerEnvironment().APP_ENV,
  });
  if (result.status === "saved") {
    revalidatePlans(parsed.data.planVersionId);
    revalidatePath("/workout");
  }
  return result;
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

function revalidatePlans(planVersionId: string): void {
  revalidatePath("/plans");
  revalidatePath(`/plans/${planVersionId}`);
}
