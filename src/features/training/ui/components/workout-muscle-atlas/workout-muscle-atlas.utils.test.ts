import { describe, expect, it } from "vitest";
import {
  readStoredTrainingActivityDraft,
  trainingActivityDraftKey,
} from "../../hooks/use-training-activity-draft/use-training-activity-draft.utils";
import geometry from "@/features/training/ui/lib/workout-muscle-atlas/regions.json";
import { regions } from "./workout-muscle-atlas.constants";
import type { AtlasProps } from "./workout-muscle-atlas.types";
import { atlasLevel, summarizeWorkout } from "./workout-muscle-atlas.utils";

function fixture(exerciseId = "push_up") {
  const exercise = {
    exerciseId,
    name: "Test",
    dose: { unit: "repetitions", scope: "total" },
    loadApplicable: false,
  };
  const set = {
    setNumber: 1,
    value: "8",
    leftValue: "",
    rightValue: "",
    directionValues: {},
    loadKg: "",
    confirmed: true,
  };
  const record = { role: "main", sessionId: "s", exerciseId, completed: false, sets: [set] };
  const props = {
    session: { role: "main", sessionId: "s", exercises: [exercise, exercise] },
    draft: { exercises: { ["main:" + exerciseId]: record } },
  } as unknown as AtlasProps;
  return { props, record, set, exercise };
}

describe("workout atlas", () => {
  it("counts each working set once, including only valid confirmed measures", () => {
    const { props, record, set } = fixture();
    const warmup = { ...set, kind: "warmup", setNumber: 2 };
    record.sets.push(
      set,
      warmup,
      { ...set, value: "", setNumber: 3 },
      { ...set, confirmed: false, setNumber: 4 },
    );
    expect(summarizeWorkout(props)).toMatchObject({
      eligible: 1,
      mapped: 1,
      pending: 1,
      scores: [
        { muscle: "chest", score: 1 },
        { muscle: "triceps", score: 0.5 },
        { muscle: "frontShoulders", score: 0.5 },
      ],
    });
    record.completed = true;
    expect(summarizeWorkout(props).scores[0].score).toBe(2);
    record.completed = false;
    set.confirmed = false;
    expect(summarizeWorkout(props).scores).toEqual([]);
  });
  it("adds one set to primary groups and half to assisting groups for each confirmed set", () => {
    const { props, record, set } = fixture();
    record.sets.push({ ...set, setNumber: 2 });
    expect(summarizeWorkout(props).scores).toEqual([
      { muscle: "chest", direct: 2, assisted: 0, score: 2 },
      { muscle: "triceps", direct: 0, assisted: 2, score: 1 },
      { muscle: "frontShoulders", direct: 0, assisted: 2, score: 1 },
    ]);
  });
  it("ignores skipped exercises with valid confirmed sets", () => {
    const { props, exercise } = fixture();
    expect(summarizeWorkout(props).eligible).toBe(1);
    Object.assign(exercise, { status: "skipped" });
    expect(summarizeWorkout(props)).toMatchObject({ eligible: 0, pending: 0, scores: [] });
  });
  it("follows edited, removed and restored sets", () => {
    const { props, record, set } = fixture();
    const second = { ...set, setNumber: 2 };
    record.sets.push(second);
    second.value = "";
    expect(summarizeWorkout(props).scores[0].score).toBe(1);
    second.value = "10";
    expect(summarizeWorkout(props).scores[0].score).toBe(2);

    const expected = summarizeWorkout(props);
    const stored = {
      version: 1,
      activityId: "a",
      civilDate: "2026-09-17",
      expectedRevision: 0,
      status: "paused",
      startedAt: "2026-09-17T12:00:00.000Z",
      intervals: [{ startedAt: "2026-09-17T12:00:00.000Z", endedAt: "2026-09-17T12:10:00.000Z" }],
      exercises: props.draft.exercises,
    };
    window.localStorage.setItem(
      trainingActivityDraftKey("2026-09-17", "a"),
      JSON.stringify(stored),
    );
    const restored = readStoredTrainingActivityDraft(window.localStorage, "2026-09-17", "a");
    window.localStorage.clear();
    expect(restored).not.toBeNull();
    expect(summarizeWorkout({ session: props.session, draft: restored! })).toEqual(expected);

    record.sets.pop();
    expect(summarizeWorkout(props).scores[0].score).toBe(1);
  });
  it("reports missing mappings and ignores unrelated drafts", () => {
    const { props, record } = fixture("unknown");
    expect(summarizeWorkout(props)).toMatchObject({
      missing: ["Test"],
      eligible: 1,
      mapped: 0,
      scores: [],
    });
    record.sessionId = "other";
    expect(summarizeWorkout(props).eligible).toBe(0);
  });
  it("uses absolute bands and existing anatomical paths", () => {
    expect([0, 0.5, 1, 1.5, 3, 4, 5, 6].map(atlasLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
    const keys = new Set(
      [...Object.keys(geometry.front), ...Object.keys(geometry.back)].map((k) => k.slice(0, -2)),
    );
    expect(
      Object.values(regions)
        .flat()
        .filter((k) => !keys.has(k)),
    ).toEqual([]);
    const used = new Set<string>(Object.values(regions).flat());
    expect([...keys].filter((key) => !used.has(key))).toEqual([]);
  });
});
