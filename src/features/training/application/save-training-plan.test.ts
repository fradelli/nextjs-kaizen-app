import { describe, expect, it, vi } from "vitest";

import type { TrainingPlanComposition } from "../domain/training-plan-composition.types";
import { getTrainingPlanComposition, saveTrainingPlan } from "./save-training-plan";
import type { TrainingPlanCompositionRepository } from "./training-repository";

const workspaceId = "00000000-0000-4000-8000-000000000001";
const planId = "0b9f1f0e-3a55-4f2b-9d7e-8f6c1b2a3c4d";
const idempotencyKey = "5D3C2B1A-0F9E-4D8C-B7A6-958473625140";

const composition: TrainingPlanComposition = {
  name: " Força na areia ",
  workouts: [
    {
      id: "forca-a",
      role: "main",
      name: "Força A",
      targetDurationMinutes: 45,
      shortDurationMinutes: null,
      intensity: null,
      notes: null,
      preparationIds: [],
      exercises: [
        {
          id: "squat",
          exerciseId: "loaded_squat",
          priority: null,
          notes: null,
          block: null,
          sets: [
            {
              id: "s1",
              kind: "warmup",
              targetMinimum: 10,
              targetMaximum: 10,
              loadKg: "20,0",
              restSeconds: 45,
            },
          ],
        },
      ],
    },
  ],
};

function dependenciesWith(repository: Partial<TrainingPlanCompositionRepository>) {
  const full: TrainingPlanCompositionRepository = {
    findTrainingPlanExerciseOptions: vi.fn(async () => [
      { exerciseId: "loaded_squat", name: "Agachamento carregado", loadApplicable: true },
    ]),
    saveTrainingPlan: vi.fn(async () => ({
      status: "saved" as const,
      planId,
      revision: 1,
      planVersionId: planId,
    })),
    findTrainingPlanComposition: vi.fn(async () => null),
    ...repository,
  };
  return {
    repository: full,
    environment: "local" as const,
    resolveWorkspace: () => ({ workspaceId }),
  };
}

describe("saveTrainingPlan", () => {
  it("saves the normalized composition in the server workspace", async () => {
    const dependencies = dependenciesWith({});

    await expect(
      saveTrainingPlan(dependencies, {
        planId,
        expectedRevision: null,
        idempotencyKey,
        composition,
      }),
    ).resolves.toMatchObject({ status: "saved", revision: 1 });

    expect(dependencies.repository.findTrainingPlanExerciseOptions).toHaveBeenCalledWith([
      "loaded_squat",
    ]);
    expect(dependencies.repository.saveTrainingPlan).toHaveBeenCalledWith({
      workspaceId,
      environment: "local",
      planId,
      expectedRevision: null,
      idempotencyKey: idempotencyKey.toLowerCase(),
      composition: expect.objectContaining({ name: "Força na areia" }),
    });
    const saved = vi.mocked(dependencies.repository.saveTrainingPlan).mock.calls[0]![0];
    expect(saved.composition.workouts[0]?.exercises[0]?.sets[0]?.loadKg).toBe("20");
  });

  it("rejects malformed identities before reading anything", async () => {
    const dependencies = dependenciesWith({});

    for (const input of [
      { planId: "imported_plan", expectedRevision: null, idempotencyKey },
      { planId: "with space", expectedRevision: 2, idempotencyKey },
      { planId, expectedRevision: -1, idempotencyKey },
      { planId, expectedRevision: 1.5, idempotencyKey },
      { planId, expectedRevision: null, idempotencyKey: "retry-1" },
    ])
      await expect(
        saveTrainingPlan(dependencies, { ...input, composition }),
      ).resolves.toMatchObject({ status: "invalid" });
    expect(dependencies.repository.findTrainingPlanExerciseOptions).not.toHaveBeenCalled();
    expect(dependencies.repository.saveTrainingPlan).not.toHaveBeenCalled();
  });

  it("edits an imported plan by its text ID and returns validation issues without saving", async () => {
    const dependencies = dependenciesWith({
      findTrainingPlanExerciseOptions: vi.fn(async () => []),
    });

    await expect(
      saveTrainingPlan(dependencies, {
        planId: "training_2026_09_v1",
        expectedRevision: 0,
        idempotencyKey,
        composition,
      }),
    ).resolves.toEqual({
      status: "invalid",
      issues: [{ itemId: "squat", field: "exerciseId", code: "unknown" }],
    });
    expect(dependencies.repository.saveTrainingPlan).not.toHaveBeenCalled();
  });
});

describe("getTrainingPlanComposition", () => {
  it("returns null for a malformed address and lists main workouts before warm-ups", async () => {
    const warmup = { ...composition.workouts[0]!, id: "aquecimento", role: "preparation" as const };
    const dependencies = dependenciesWith({
      findTrainingPlanComposition: vi.fn(async () => ({
        planId,
        planVersionId: planId,
        revision: 3,
        active: false,
        composition: { ...composition, workouts: [warmup, composition.workouts[0]!] },
      })),
    });

    await expect(
      getTrainingPlanComposition(dependencies, { planVersionId: "x" }),
    ).resolves.toBeNull();
    const found = await getTrainingPlanComposition(dependencies, { planVersionId: planId });

    expect(found?.composition.workouts.map((workout) => workout.id)).toEqual([
      "forca-a",
      "aquecimento",
    ]);
    expect(dependencies.repository.findTrainingPlanComposition).toHaveBeenCalledWith({
      workspaceId,
      environment: "local",
      planVersionId: planId,
    });
  });
});
