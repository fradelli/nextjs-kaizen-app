"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ActionMessage } from "@/components/shared/action-message/action-message";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import type { RunInput, RunStep } from "@/features/training/application/workout-run.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import { WorkoutExercises } from "@/features/training/ui/components/workout-exercises/workout-exercises";
import { isTrainingSetPerformed } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";
import { WorkoutScopeDialog } from "./components/workout-scope-dialog/workout-scope-dialog";
import type { WorkoutRunEditorProps } from "./workout-run-editor.types";
import { emptyRunSet, runSetKey, withMeasure } from "./workout-run-editor.utils";

type Scope = NonNullable<RunInput["scope"]>;

/**
 * The running workout: the exercise cards of the program, whose rows record what was done. A set
 * added here belongs to this workout only. Every other change needs the edit of the workout, which
 * locks the records and asks once, on save, where its changes apply.
 */
export function WorkoutRunEditor({
  run,
  edit,
  session,
  catalog,
  disabled = false,
  onEdit,
  onSetChange,
  comments,
  onComment,
  onComplete,
  onRest,
}: WorkoutRunEditorProps) {
  const t = useTranslations("workoutRun");
  const [dependent, setDependent] = useState<Scope | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exercises = new Map(session.exercises.map((item) => [item.prescriptionId, item]));
  const actualOf = (item: TrainingPlanExercise, index: number) =>
    run.sets[runSetKey(item.id, item.sets[index]!.id)] ??
    emptyRunSet(index + 1, item.sets[index]!.kind);

  async function apply(steps: readonly RunStep[], scope: Scope, dependencies = false) {
    setSaving(true);
    setError(null);
    const result = await onEdit(steps, scope, dependencies);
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

  return (
    <>
      {error || catalog.failed ? (
        <ActionMessage tone="error">{error ?? t("catalogFailed")}</ActionMessage>
      ) : null}
      <WorkoutExercises
        exercises={edit.exercises ?? run.exercises}
        catalog={catalog.items}
        disabled={disabled || saving}
        session={session}
        record={{
          disabled: disabled || edit.editing,
          editing: edit.editing,
          finished: (item) => run.completed?.[item.id] === true,
          onFinish: (item, finished) => onComplete(item.id, finished),
          set: actualOf,
          onMeasure: ({ exercise: item, set, index }, field, value) => {
            const exercise = exercises.get(item.id)!;
            const key = runSetKey(item.id, set.id);
            const next = withMeasure(actualOf(item, index), field, value);
            const valid = isTrainingSetPerformed(next, exercise.dose, exercise.loadApplicable);
            onSetChange(key, valid ? next : { ...next, confirmed: false });
            if (!valid && run.rest?.key === key) onRest(undefined);
          },
          onToggle: ({ exercise: item, set, index }) => {
            const key = runSetKey(item.id, set.id);
            const actual = actualOf(item, index);
            const confirmed = !actual.confirmed;
            onSetChange(key, { ...actual, confirmed });
            if (confirmed && set.restSeconds)
              onRest({ key, endsAt: Date.now() + set.restSeconds * 1000 });
            else if (!confirmed && run.rest?.key === key) onRest(undefined);
          },
          comment: (item) => comments[item.exerciseId] ?? "",
          onComment: (item, comment) => onComment(item.exerciseId, comment),
        }}
        onChange={(next, added, change) => {
          if (added.length) catalog.add(added);
          if (edit.editing) edit.add({ next, change });
          else void apply([{ next, change }], "today");
        }}
      />
      {edit.asking && !dependent ? (
        <WorkoutScopeDialog
          pending={saving}
          onChoose={(scope) => void apply(edit.steps, scope)}
          onClose={edit.keepEditing}
        />
      ) : null}
      {dependent ? (
        <ConfirmDialog
          title={t("dependencyTitle")}
          description={t("dependencyDescription")}
          confirmLabel={t("dependencyConfirm")}
          cancelLabel={t("cancel")}
          pending={saving}
          onConfirm={() => void apply(edit.steps, dependent, true)}
          onClose={() => {
            setDependent(null);
            edit.keepEditing();
          }}
        />
      ) : null}
    </>
  );
}

const errorKeys = {
  ok: "failed",
  locked: "locked",
  invalid: "failed",
  conflict: "conflict",
  dependency: "failed",
} as const;
