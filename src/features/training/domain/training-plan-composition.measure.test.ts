import { describe, expect, it } from "vitest";

import {
  normalizeTrainingPlanComposition,
  validateTrainingPlanComposition,
} from "./training-plan-composition.rules";
import type {
  TrainingPlanComposition,
  TrainingPlanExerciseRules,
  TrainingPlanSet,
} from "./training-plan-composition.types";

const plan = (exerciseId: string, set: Partial<TrainingPlanSet>): TrainingPlanComposition => ({
  name: "Plano",
  workouts: [
    {
      id: "w1",
      role: "main",
      name: "A",
      targetDurationMinutes: 45,
      shortDurationMinutes: null,
      intensity: null,
      notes: null,
      preparationIds: [],
      exercises: [
        {
          id: "e1",
          exerciseId,
          priority: null,
          notes: null,
          block: null,
          sets: [
            {
              id: "s1",
              kind: "work",
              targetMinimum: 30,
              targetMaximum: 30,
              loadKg: null,
              restSeconds: 90,
              ...set,
            },
          ],
        },
      ],
    },
  ],
});

const rules = new Map<string, TrainingPlanExerciseRules>([
  ["farmers_walk_bilateral_com_halteres", { loadApplicable: true, measure: "distance" }],
  ["corrida", { loadApplicable: false, measure: "distanceTime" }],
  ["prancha", { loadApplicable: false, measure: "seconds" }],
  ["legacy", { loadApplicable: true }],
]);

const issues = (composition: TrainingPlanComposition) =>
  validateTrainingPlanComposition(normalizeTrainingPlanComposition(composition), rules);

describe("measured sets", () => {
  it("accepts a carry with 24 kg over 30 m and keeps both values", () => {
    const composition = normalizeTrainingPlanComposition(
      plan("farmers_walk_bilateral_com_halteres", { loadKg: "24,0" }),
    );
    expect(validateTrainingPlanComposition(composition, rules)).toEqual([]);
    expect(composition.workouts[0]!.exercises[0]!.sets[0]).toMatchObject({
      targetMinimum: 30,
      loadKg: "24",
    });
  });

  it("requires the time of each set measured by distance and time", () => {
    expect(issues(plan("corrida", {}))).toEqual([
      { itemId: "s1", field: "durationSeconds", code: "required" },
    ]);
    expect(issues(plan("corrida", { durationSeconds: 600 }))).toEqual([]);
  });

  it("refuses a time on any other measure and an invalid time", () => {
    expect(issues(plan("prancha", { durationSeconds: 30 }))).toEqual([
      { itemId: "s1", field: "durationSeconds", code: "not_applicable" },
    ]);
    expect(issues(plan("legacy", { durationSeconds: 30 }))).toEqual([
      { itemId: "s1", field: "durationSeconds", code: "not_applicable" },
    ]);
    expect(issues(plan("corrida", { durationSeconds: 0 }))).toEqual([
      { itemId: "s1", field: "durationSeconds", code: "invalid" },
    ]);
  });

  it("refuses a load on an exercise without load", () => {
    expect(issues(plan("prancha", { loadKg: "10" }))).toEqual([
      { itemId: "s1", field: "loadKg", code: "not_applicable" },
    ]);
  });

  it("keeps sets without a time in their earlier shape", () => {
    const set = normalizeTrainingPlanComposition(plan("legacy", { durationSeconds: null }))
      .workouts[0]!.exercises[0]!.sets[0]!;
    expect("durationSeconds" in set).toBe(false);
  });
});
