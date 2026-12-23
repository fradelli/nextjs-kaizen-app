import { describe, expect, it, vi } from "vitest";

import {
  activateNutritionPlan,
  getNutritionPlanComposition,
  saveNutritionPlan,
} from "./manage-nutrition-plans";
import type { NutritionPlanRepository } from "./nutrition-plan.types";

const planId = "0b9f1f0e-3a55-4f2b-9d7e-8f6c1b2a3c4d";
const key = "5D3C2B1A-0F9E-4D8C-B7A6-958473625140";

function setup() {
  const repository: NutritionPlanRepository = {
    listNutritionPlans: vi.fn().mockResolvedValue([]),
    saveNutritionPlan: vi.fn().mockResolvedValue({ status: "saved" }),
    findNutritionPlanComposition: vi.fn().mockResolvedValue(null),
    activateNutritionPlan: vi.fn().mockResolvedValue({ status: "saved" }),
  };
  return { repository, resolveWorkspace: () => ({ workspaceId: "workspace" }) };
}

const composition = { name: " Semana ", dayTypes: [], meals: [] };

describe("nutrition plan use cases", () => {
  it("saves a normalized plan in the server workspace with a lowercase key", async () => {
    const dependencies = setup();
    await saveNutritionPlan(dependencies, {
      planId,
      expectedRevision: null,
      idempotencyKey: key,
      composition,
    });
    expect(dependencies.repository.saveNutritionPlan).toHaveBeenCalledWith({
      workspaceId: "workspace",
      planId,
      expectedRevision: null,
      idempotencyKey: key.toLowerCase(),
      composition: { name: "Semana", dayTypes: [], meals: [] },
    });
  });

  it.each([
    [{ planId: "not-a-uuid", expectedRevision: null }, "planId"],
    [{ planId: "imported plan", expectedRevision: 1 }, "planId"],
    [{ planId, expectedRevision: -1 }, "expectedRevision"],
    [{ planId, expectedRevision: 1.5 }, "expectedRevision"],
    [{ planId, expectedRevision: null, idempotencyKey: "again" }, "idempotencyKey"],
    [{ planId, expectedRevision: null, composition: { ...composition, name: " " } }, "name"],
  ])("refuses invalid input before the database %#", async (override, field) => {
    const dependencies = setup();
    const result = await saveNutritionPlan(dependencies, {
      idempotencyKey: key,
      composition,
      ...override,
    } as never);
    expect(result).toMatchObject({
      status: "invalid",
      issues: [expect.objectContaining({ field })],
    });
    expect(dependencies.repository.saveNutritionPlan).not.toHaveBeenCalled();
  });

  it("edits an imported plan by its plan ID", async () => {
    const dependencies = setup();
    await saveNutritionPlan(dependencies, {
      planId: "nutrition_2026_09_v1",
      expectedRevision: 0,
      idempotencyKey: key,
      composition,
    });
    expect(dependencies.repository.saveNutritionPlan).toHaveBeenCalledOnce();
  });

  it("opens and activates only addresses that are UUIDs, in the server workspace", async () => {
    const dependencies = setup();
    expect(await getNutritionPlanComposition(dependencies, { planVersionId: "x" })).toBeNull();
    expect(await activateNutritionPlan(dependencies, { planVersionId: "x" })).toEqual({
      status: "invalid",
    });
    await getNutritionPlanComposition(dependencies, { planVersionId: planId });
    await activateNutritionPlan(dependencies, { planVersionId: planId });
    const expected = { workspaceId: "workspace", planVersionId: planId };
    expect(dependencies.repository.findNutritionPlanComposition).toHaveBeenCalledWith(expected);
    expect(dependencies.repository.activateNutritionPlan).toHaveBeenCalledWith(expected);
  });
});
