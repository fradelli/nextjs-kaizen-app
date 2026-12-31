"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import type { RunStep } from "@/features/training/application/workout-run.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import type {
  WorkoutExercisesProps,
  WorkoutRecord,
} from "@/features/training/ui/components/workout-exercises/workout-exercises.types";
import { isTrainingSetPerformed } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";
import {
  emptyRunSet,
  runSetKey,
  withMeasure,
} from "@/features/training/ui/lib/workout-run-sets/workout-run-sets";
import type { UseWorkoutRunRecordInput, WorkoutRunScope } from "./use-workout-run-record.types";

/**
 * What the exercise cards record during a workout. A set added here belongs to this workout only.
 * Every other change needs the edit of the workout, which locks the records and asks once, on
 * save, where its changes apply.
 */
export function useWorkoutRunRecord({
  draft,
  session,
  edit,
  execution,
  disabled,
  onCatalog,
}: UseWorkoutRunRecordInput) {
  const t = useTranslations("workoutRun");
  const [dependent, setDependent] = useState<WorkoutRunScope | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = draft?.run;
  const exercises = new Map(session.exercises.map((item) => [item.prescriptionId, item]));
  const actualOf = (item: TrainingPlanExercise, index: number) =>
    run?.sets[runSetKey(item.id, item.sets[index]!.id)] ??
    emptyRunSet(index + 1, item.sets[index]!.kind);

  async function apply(steps: readonly RunStep[], scope: WorkoutRunScope, dependencies = false) {
    setSaving(true);
    setError(null);
    const result = await execution.editRun(steps, scope, dependencies);
    setSaving(false);
    if (result?.status === "dependency" && !dependencies) {
      setDependent(scope);
      return;
    }
    setDependent(null);
    if (result?.status === "ok") {
      edit.close();
      return;
    }
    // The changes stay on the screen, so the person can try again.
    edit.keepEditing();
    setError(t(result ? errorKeys[result.status] : "failed"));
  }

  const record: WorkoutRecord = {
    disabled: disabled || edit.editing,
    editing: edit.editing,
    finished: (item) => run?.completed?.[item.id] === true,
    onFinish: (item, finished) => execution.completeRunExercise(item.id, finished),
    set: actualOf,
    onMeasure: ({ exercise: item, set, index }, field, value) => {
      const exercise = exercises.get(item.id)!;
      const key = runSetKey(item.id, set.id);
      const next = withMeasure(actualOf(item, index), field, value);
      const valid = isTrainingSetPerformed(next, exercise.dose, exercise.loadApplicable);
      execution.updateRunSet(key, valid ? next : { ...next, confirmed: false });
      if (!valid && run?.rest?.key === key) execution.setRunRest(undefined);
    },
    onToggle: ({ exercise: item, set, index }) => {
      const key = runSetKey(item.id, set.id);
      const actual = actualOf(item, index);
      const confirmed = !actual.confirmed;
      execution.updateRunSet(key, { ...actual, confirmed });
      if (confirmed && set.restSeconds)
        execution.setRunRest({ key, endsAt: Date.now() + set.restSeconds * 1000 });
      else if (!confirmed && run?.rest?.key === key) execution.setRunRest(undefined);
    },
    comment: (item) => draft?.exercises[`main:${item.exerciseId}`]?.comment ?? "",
    onComment: (item, comment) => execution.commentRunExercise(item.exerciseId, comment),
  };
  const change: WorkoutExercisesProps["onChange"] = (next, added, change) => {
    if (added.length) onCatalog(added);
    if (edit.editing) edit.add({ next, change });
    else void apply([{ next, change }], "today");
  };

  return {
    record,
    change,
    saving,
    error,
    /** Whether other workouts depend on the change, which then waits for a second answer. */
    askingDependencies: dependent !== null,
    applyTo: (scope: WorkoutRunScope) => void apply(edit.steps, scope),
    applyWithDependencies: () => void apply(edit.steps, dependent!, true),
    cancelDependencies: () => {
      setDependent(null);
      edit.keepEditing();
    },
  };
}

export type WorkoutRunRecord = ReturnType<typeof useWorkoutRunRecord>;

const errorKeys = {
  ok: "failed",
  locked: "locked",
  invalid: "failed",
  conflict: "conflict",
  dependency: "failed",
} as const;
