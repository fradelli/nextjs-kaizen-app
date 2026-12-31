import type {
  TrainingPlanComposition,
  TrainingPlanWorkout,
} from "@/features/training/domain/training-plan-composition.types";
import type { ProgramEditorDraft } from "./program-editor.types";

export function draftKey(planId: string): string {
  return `kaizen:program-draft:${planId}`;
}

export function readDraft(storage: Storage, planId: string): ProgramEditorDraft | null {
  try {
    const raw = storage.getItem(draftKey(planId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as ProgramEditorDraft;
    return draft && Array.isArray(draft.composition?.workouts) ? draft : null;
  } catch {
    return null;
  }
}

export function newWorkout(name: string): TrainingPlanWorkout {
  return {
    id: crypto.randomUUID(),
    role: "main",
    name,
    targetDurationMinutes: 60,
    shortDurationMinutes: null,
    intensity: null,
    notes: null,
    preparationIds: [],
    exercises: [],
  };
}

/** A workout can start only once saved, unchanged, unlocked, and with exercises. */
export function canStart(
  workout: TrainingPlanWorkout,
  state: Readonly<{ saved: boolean; dirty: boolean; locked: boolean }>,
): boolean {
  return (
    state.saved &&
    !state.dirty &&
    !state.locked &&
    workout.role === "main" &&
    workout.exercises.length > 0
  );
}

export function sameComposition(a: TrainingPlanComposition, b: TrainingPlanComposition): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const WORKOUT_PARAM = "workout";

/** The address of a workout inside the program page, relative to that page. */
export function workoutHref(id: string): string {
  return `?${WORKOUT_PARAM}=${encodeURIComponent(id)}`;
}

export function readOpenWorkout(search: string): string | null {
  return new URLSearchParams(search).get(WORKOUT_PARAM);
}
