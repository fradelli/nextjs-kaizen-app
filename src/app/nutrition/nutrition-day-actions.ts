"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import {
  chooseNutritionDayType,
  type ChooseNutritionDayTypeResult,
} from "@/features/nutrition/application/choose-nutrition-day-type";
import {
  recordNutritionMeal,
  type RecordNutritionMealResult,
} from "@/features/nutrition/application/record-nutrition-meal";
import { PrismaNutritionDayRepository } from "@/features/nutrition/data/prisma-nutrition-day-repository";
import { getDatabaseClient } from "@/lib/db/client";
import { assertSameOriginRequest, InvalidRequestOriginError } from "@/lib/security/request-origin";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

// The strict schema also refuses a workspace sent by the client.
const chooseSchema = z.strictObject({
  civilDate: z.string().max(10),
  dayTypeDefinitionId: z.uuid(),
  expectedRevision: z.number().int().min(0).nullable(),
});

const itemSchema = z.strictObject({
  food: z.string().max(400),
  quantity: z.string().max(400).nullable(),
  unit: z.string().max(400).nullable(),
  eaten: z.boolean(),
  extra: z.boolean(),
});
const recordBase = {
  operationId: z.uuid(),
  civilDate: z.string().max(10),
  planVersionId: z.uuid(),
  mealDefinitionId: z.uuid(),
  expectedRevision: z.number().int().min(0).nullable(),
};
// Generous bounds on the payload; the domain applies the recording limits.
const recordSchema = z.discriminatedUnion("action", [
  z.strictObject({
    ...recordBase,
    action: z.literal("conclude"),
    optionDefinitionId: z.uuid(),
    items: z.array(itemSchema).max(200),
    comment: z.string().max(4000).nullable(),
  }),
  z.strictObject({ ...recordBase, action: z.literal("reopen") }),
]);

/** Conclude a meal with the option on screen, or reopen it to correct it. */
export async function recordNutritionMealAction(
  input: unknown,
): Promise<RecordNutritionMealResult> {
  if (!(await isSameOrigin())) return { status: "invalid" };
  const parsed = recordSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const result = await recordNutritionMeal(dependencies(), parsed.data);
  if (result.status === "saved") revalidatePath("/nutrition");
  return result;
}

/** Record the day type the person chose for a date. */
export async function chooseNutritionDayTypeAction(
  input: unknown,
): Promise<ChooseNutritionDayTypeResult> {
  if (!(await isSameOrigin())) return { status: "invalid" };
  const parsed = chooseSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const result = await chooseNutritionDayType(dependencies(), parsed.data);
  if (result.status === "saved") revalidatePath("/nutrition");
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

function dependencies() {
  return {
    repository: new PrismaNutritionDayRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  };
}
