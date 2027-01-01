"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import {
  activateNutritionPlan,
  deleteNutritionPlan,
  orderNutritionPlans,
  renameNutritionPlan,
  saveNutritionPlan,
} from "@/features/nutrition/application/manage-nutrition-plans";
import type {
  ActivateNutritionPlanResult,
  DeleteNutritionPlanResult,
  RenameNutritionPlanResult,
  SaveNutritionPlanResult,
} from "@/features/nutrition/application/nutrition-plan.types";
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import { getDatabaseClient } from "@/lib/db/client";
import { planOrderLimit } from "@/features/plans/domain/plan-order.rules";
import { assertSameOriginRequest, InvalidRequestOriginError } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

const optionalText = z.string().max(4000).nullable();
const itemSchema = z.strictObject({
  food: z.string().max(400),
  quantity: optionalText,
  unit: optionalText,
});
const optionSchema = z.strictObject({
  id: z.string().max(200),
  label: z.string().max(400),
  note: optionalText,
  items: z.array(itemSchema).max(100),
});
const mealSchema = z.strictObject({
  id: z.string().max(200),
  label: z.string().max(400),
  defaultTime: z.string().max(20).nullable(),
  required: z.boolean(),
  note: optionalText,
  options: z.array(optionSchema).max(50),
});
const dayTypeSchema = z.strictObject({
  id: z.string().max(200),
  label: z.string().max(400),
  minimumKcal: z.number().nullable(),
  maximumKcal: z.number().nullable(),
  note: optionalText,
  mealIds: z.array(z.string().max(200)).max(50),
});
// Generous bounds on the payload size; the domain applies the plan limits.
const saveSchema = z.strictObject({
  planId: z.string().max(200),
  expectedRevision: z.number().nullable(),
  idempotencyKey: z.string().max(100),
  composition: z.strictObject({
    name: z.string().max(400),
    dayTypes: z.array(dayTypeSchema).max(50),
    meals: z.array(mealSchema).max(50),
  }),
});
const activateSchema = z.strictObject({ planVersionId: z.uuid() });
const orderSchema = z.strictObject({
  planIds: z.array(z.string().min(1).max(200)).max(planOrderLimit),
  activate: z.uuid().nullable(),
});
const renameSchema = activateSchema.extend({ name: z.string().max(400) });

/**
 * Create a nutrition plan, or save a new version of one, in one transaction. Repeating the call
 * with the same idempotency key returns the first result.
 */
export async function saveNutritionPlanAction(input: unknown): Promise<SaveNutritionPlanResult> {
  if (!(await isSameOrigin())) return invalidSave("origin");
  // The strict schema also refuses a workspace sent by the client.
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return invalidSave("payload");
  const result = await saveNutritionPlan(dependencies(), parsed.data);
  if (result.status === "saved") revalidatePath("/programs", "layout");
  return result;
}

/** Give the plan the name the person typed. */
export async function renameNutritionPlanAction(
  input: unknown,
): Promise<RenameNutritionPlanResult> {
  if (!(await isSameOrigin())) return { status: "failed" };
  const parsed = renameSchema.safeParse(input);
  if (!parsed.success) return { status: "failed" };
  const result = await renameNutritionPlan(dependencies(), {
    ...parsed.data,
    idempotencyKey: randomUUID(),
  });
  if (result.status === "saved") {
    revalidatePath("/programs", "layout");
    revalidatePath("/nutrition");
  }
  return result;
}

/** Delete the plan; its versions stay for the meals recorded with them. */
export async function deleteNutritionPlanAction(
  input: unknown,
): Promise<DeleteNutritionPlanResult> {
  if (!(await isSameOrigin())) return { status: "invalid" };
  const parsed = activateSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const result = await deleteNutritionPlan(dependencies(), parsed.data);
  if (result.status === "saved") revalidatePath("/programs", "layout");
  return result;
}

/** Make the plan version the only active nutrition plan of the workspace. */
export async function activateNutritionPlanAction(
  input: unknown,
): Promise<ActivateNutritionPlanResult> {
  if (!(await isSameOrigin())) return { status: "invalid" };
  const parsed = activateSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const result = await activateNutritionPlan(dependencies(), parsed.data);
  if (result.status === "saved") {
    revalidatePath("/programs", "layout");
    revalidatePath("/nutrition");
  }
  return result;
}

/** Save the order of the plans; the one left at the top can become the main one with it. */
export async function orderNutritionPlansAction(
  input: unknown,
): Promise<ActivateNutritionPlanResult> {
  if (!(await isSameOrigin())) return { status: "invalid" };
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const result = await orderNutritionPlans(dependencies(), parsed.data);
  if (result.status === "saved") {
    revalidatePath("/programs", "layout");
    if (parsed.data.activate) revalidatePath("/nutrition");
  }
  return result;
}

async function isSameOrigin(): Promise<boolean> {
  try {
    assertSameOriginRequest(await headers());
    return true;
  } catch (error) {
    if (error instanceof InvalidRequestOriginError) return false;
    throw error;
  }
}

function invalidSave(field: string): SaveNutritionPlanResult {
  return { status: "invalid", issues: [{ itemId: null, field, code: "invalid" }] };
}

function dependencies() {
  return {
    repository: new PrismaNutritionPlanRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  };
}
