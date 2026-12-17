import { describe, expect, it } from "vitest";

import {
  compareTrainingSessionsInPlanOrder,
  deriveImportedTrainingPlanSets,
  normalizeTrainingPlanComposition,
  placeTrainingPlanBlocks,
  summarizeTrainingPlanSets,
  trainingPlanLimits,
  validateTrainingPlanComposition,
} from "./training-plan-composition.rules";
import type {
  TrainingPlanComposition,
  TrainingPlanExercise,
  TrainingPlanSet,
  TrainingPlanWorkout,
} from "./training-plan-composition.types";

const set = (id: string, overrides: Partial<TrainingPlanSet> = {}): TrainingPlanSet => ({
  id,
  kind: "work",
  targetMinimum: 10,
  targetMaximum: 10,
  loadKg: null,
  restSeconds: 60,
  ...overrides,
});

const exercise = (
  id: string,
  overrides: Partial<TrainingPlanExercise> = {},
): TrainingPlanExercise => ({
  id,
  exerciseId: "loaded_squat",
  priority: null,
  notes: null,
  block: null,
  sets: [set(`${id}-set`)],
  ...overrides,
});

const workout = (
  id: string,
  overrides: Partial<TrainingPlanWorkout> = {},
): TrainingPlanWorkout => ({
  id,
  role: "main",
  name: "Força A",
  targetDurationMinutes: 45,
  shortDurationMinutes: null,
  intensity: null,
  notes: null,
  preparationIds: [],
  exercises: [exercise(`${id}-squat`)],
  ...overrides,
});

const plan = (workouts: readonly TrainingPlanWorkout[]): TrainingPlanComposition => ({
  name: "Força na areia",
  workouts,
});

const rules = new Map([
  ["loaded_squat", { loadApplicable: true }],
  ["bodyweight_squat", { loadApplicable: false }],
]);

function issuesOf(composition: TrainingPlanComposition) {
  return validateTrainingPlanComposition(normalizeTrainingPlanComposition(composition), rules);
}

describe("normalizeTrainingPlanComposition", () => {
  it("trims names and text, turns blank text into null, and writes loads canonically", () => {
    const normalized = normalizeTrainingPlanComposition({
      name: "  Força   na areia ",
      workouts: [
        workout("a", {
          name: " Força  A ",
          notes: "   ",
          intensity: " alta ",
          exercises: [
            exercise("squat", {
              notes: "",
              sets: [
                set("s1", { loadKg: "042,50" }),
                set("s2", { loadKg: "40.000" }),
                set("s3", { loadKg: " " }),
                set("s4", { loadKg: "abc" }),
              ],
            }),
          ],
        }),
      ],
    });

    expect(normalized.name).toBe("Força na areia");
    expect(normalized.workouts[0]).toMatchObject({
      name: "Força A",
      notes: null,
      intensity: "alta",
    });
    expect(normalized.workouts[0]?.exercises[0]?.notes).toBeNull();
    expect(normalized.workouts[0]?.exercises[0]?.sets.map((item) => item.loadKg)).toEqual([
      "42.5",
      "40",
      null,
      "abc",
    ]);
  });
});

describe("validateTrainingPlanComposition", () => {
  it("accepts the acceptance plan and a plan still being assembled", () => {
    expect(
      issuesOf(
        plan([
          workout("forca-a", {
            exercises: [
              exercise("squat", {
                sets: [
                  set("s1", { kind: "warmup", loadKg: "20", restSeconds: 45 }),
                  set("s2", {
                    targetMinimum: 12,
                    targetMaximum: 12,
                    loadKg: "40",
                    restSeconds: 90,
                  }),
                  set("s3", { targetMinimum: 8, targetMaximum: 8, loadKg: "0", restSeconds: 120 }),
                ],
              }),
            ],
          }),
        ]),
      ),
    ).toEqual([]);
    expect(issuesOf(plan([]))).toEqual([]);
    expect(issuesOf(plan([workout("empty", { exercises: [] })]))).toEqual([]);
  });

  it("names the item and field of each problem", () => {
    const issues = issuesOf({
      name: " ",
      workouts: [
        workout("a", {
          name: "",
          targetDurationMinutes: 0,
          exercises: [
            exercise("a", { exerciseId: "unknown", sets: [] }),
            exercise("bodyweight", {
              exerciseId: "bodyweight_squat",
              sets: [
                set("s1", { loadKg: "10" }),
                set("s2", { targetMinimum: 0, targetMaximum: 8, restSeconds: -1 }),
                set("s3", { targetMinimum: 10, targetMaximum: 8, loadKg: "1.2345" }),
                set("s3", { kind: "drop" as never }),
              ],
            }),
          ],
        }),
      ],
    });

    expect(issues).toEqual(
      expect.arrayContaining([
        { itemId: null, field: "name", code: "required" },
        { itemId: "a", field: "name", code: "required" },
        { itemId: "a", field: "targetDurationMinutes", code: "invalid" },
        { itemId: "a", field: "id", code: "duplicate" },
        { itemId: "a", field: "exerciseId", code: "unknown" },
        { itemId: "a", field: "sets", code: "required" },
        { itemId: "s1", field: "loadKg", code: "not_applicable" },
        { itemId: "s2", field: "targetMinimum", code: "invalid" },
        { itemId: "s2", field: "restSeconds", code: "invalid" },
        { itemId: "s3", field: "targetMaximum", code: "invalid" },
        { itemId: "s3", field: "loadKg", code: "invalid" },
        { itemId: "s3", field: "id", code: "duplicate" },
        { itemId: "s3", field: "kind", code: "invalid" },
      ]),
    );
  });

  it("limits the size of a plan", () => {
    const sets = Array.from({ length: trainingPlanLimits.setsPerExercise + 1 }, (_, index) =>
      set(`s${index}`),
    );
    const workouts = Array.from({ length: trainingPlanLimits.workouts + 1 }, (_, index) =>
      workout(`w${index}`),
    );

    expect(issuesOf(plan(workouts))).toContainEqual({
      itemId: null,
      field: "workouts",
      code: "too_many",
    });
    expect(issuesOf(plan([workout("a", { exercises: [exercise("x", { sets })] })]))).toContainEqual(
      { itemId: "x", field: "sets", code: "too_many" },
    );
  });

  it("accepts warm-ups only from preparation workouts of the same plan", () => {
    const warmup = workout("warmup", { role: "preparation", name: "Aquecimento" });

    expect(issuesOf(plan([workout("a", { preparationIds: ["warmup"] }), warmup]))).toEqual([]);
    for (const preparationIds of [["missing"], ["b"], ["warmup", "warmup"]])
      expect(
        issuesOf(plan([workout("a", { preparationIds }), workout("b"), warmup])),
      ).toContainEqual({ itemId: "a", field: "preparationIds", code: "invalid" });
    expect(
      issuesOf(plan([workout("a"), { ...warmup, preparationIds: ["warmup"] }])),
    ).toContainEqual({ itemId: "warmup", field: "preparationIds", code: "invalid" });
  });

  it("keeps a block together and within its size", () => {
    const alternating = { id: "b1", mode: "alternating" as const };
    const valid = [
      exercise("x", { block: alternating }),
      exercise("y", { block: alternating }),
      exercise("z", { block: { id: "b2", mode: "single" } }),
    ];

    expect(issuesOf(plan([workout("a", { exercises: valid })]))).toEqual([]);
    expect(
      issuesOf(
        plan([
          workout("a", {
            exercises: [...valid.slice(0, 2), exercise("w", { block: alternating })],
          }),
        ]),
      ),
    ).toContainEqual({ itemId: "w", field: "block", code: "invalid" });
    expect(
      issuesOf(
        plan([
          workout("a", {
            exercises: [
              exercise("x", { block: alternating }),
              exercise("y"),
              exercise("z", { block: alternating }),
            ],
          }),
        ]),
      ),
    ).toContainEqual({ itemId: "z", field: "block", code: "invalid" });
  });
});

describe("placeTrainingPlanBlocks", () => {
  it("numbers blocks in order and positions inside each block", () => {
    const alternating = { id: "b1", mode: "alternating" as const };

    expect(
      placeTrainingPlanBlocks([
        exercise("x"),
        exercise("y", { block: alternating }),
        exercise("z", { block: alternating }),
        exercise("w", { block: { id: "b2", mode: "single" } }),
      ]),
    ).toEqual([
      null,
      { ordinal: 1, position: 1 },
      { ordinal: 1, position: 2 },
      { ordinal: 2, position: 1 },
    ]);
  });
});

describe("summarizeTrainingPlanSets", () => {
  it("summarizes the work sets and the rest after the first one", () => {
    expect(
      summarizeTrainingPlanSets([
        set("s1", { kind: "warmup", targetMinimum: 10, targetMaximum: 10, restSeconds: 45 }),
        set("s2", { targetMinimum: 12, targetMaximum: 12, restSeconds: 90 }),
        set("s3", { targetMinimum: 8, targetMaximum: 8, restSeconds: 120 }),
      ]),
    ).toEqual({ sets: 3, prescribedText: "8-12", minimum: 8, maximum: 12, restSeconds: 90 });
  });

  it("uses every set when none is a work set", () => {
    expect(summarizeTrainingPlanSets([set("s1", { kind: "warmup", restSeconds: null })])).toEqual({
      sets: 1,
      prescribedText: "10",
      minimum: 10,
      maximum: 10,
      restSeconds: null,
    });
  });
});

describe("deriveImportedTrainingPlanSets", () => {
  it("repeats the imported dose and rest with stable IDs", () => {
    const sets = deriveImportedTrainingPlanSets({
      exerciseItemId: "item",
      sets: 2,
      minimum: 6,
      maximum: 8,
      restSeconds: 90,
    });

    expect(sets).toEqual([
      {
        id: "item:1",
        kind: "work",
        targetMinimum: 6,
        targetMaximum: 8,
        loadKg: null,
        restSeconds: 90,
      },
      {
        id: "item:2",
        kind: "work",
        targetMinimum: 6,
        targetMaximum: 8,
        loadKg: null,
        restSeconds: 90,
      },
    ]);
  });
});

describe("compareTrainingSessionsInPlanOrder", () => {
  it("puts saved positions first, then imported workouts by session ID", () => {
    const sessions = [
      { ordinal: null, sessionId: "t2" },
      { ordinal: 2, sessionId: "a" },
      { ordinal: null, sessionId: "t1" },
      { ordinal: 1, sessionId: "z" },
    ];

    expect(
      [...sessions].sort(compareTrainingSessionsInPlanOrder).map((item) => item.sessionId),
    ).toEqual(["z", "a", "t1", "t2"]);
  });
});
