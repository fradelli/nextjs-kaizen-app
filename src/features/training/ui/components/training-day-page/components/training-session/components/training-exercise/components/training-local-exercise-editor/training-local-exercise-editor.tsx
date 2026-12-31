"use client";

import { useTranslations } from "next-intl";

import { isTrainingSetPerformed } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";
import type { TrainingSetDraft } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.types";
import { TrainingSetAdd } from "@/features/training/ui/components/training-set-add/training-set-add";
import { TrainingSetPrevious } from "@/features/training/ui/components/training-set-previous/training-set-previous";
import { TrainingSetHead } from "@/features/training/ui/components/training-set-head/training-set-head";
import { TrainingSetRow } from "@/features/training/ui/components/training-set-row/training-set-row";
import type { TrainingLocalExerciseEditorProps } from "./training-local-exercise-editor.types";

export function TrainingLocalExerciseEditor({
  exercise,
  draft,
  onChange,
}: TrainingLocalExerciseEditorProps) {
  const t = useTranslations("training");
  const timer = draft.rest;
  function updateSetMeasure(set: TrainingSetDraft, field: string, value: string) {
    const next = field.startsWith("direction:")
      ? { ...set, directionValues: { ...set.directionValues, [field.slice(10)]: value } }
      : { ...set, [field]: value };
    if (!isTrainingSetPerformed(next, exercise.dose, exercise.loadApplicable))
      next.confirmed = false;
    onChange?.({
      ...draft,
      rest: !next.confirmed && timer?.setNumber === set.setNumber ? undefined : timer,
      sets: draft.sets.map((x) => (x.setNumber === set.setNumber ? next : x)),
    });
  }
  function toggleSetConfirmation(set: TrainingSetDraft, timestamp: number) {
    const confirmed = !set.confirmed;
    const rest =
      confirmed && exercise.restSeconds
        ? { setNumber: set.setNumber, endsAt: timestamp + exercise.restSeconds * 1000 }
        : timer?.setNumber === set.setNumber
          ? undefined
          : timer;
    onChange?.({
      ...draft,
      rest,
      sets: draft.sets.map((x) => ({
        ...x,
        confirmed: x.setNumber === set.setNumber ? confirmed : (x.confirmed ?? false),
      })),
    });
  }
  function addSet(kind: "work" | "warmup") {
    const set: TrainingSetDraft = {
      setNumber: Math.max(0, ...draft.sets.map((x) => x.setNumber)) + 1,
      kind,
      confirmed: false,
      value: "",
      leftValue: "",
      rightValue: "",
      directionValues: {},
      loadKg: "",
    };
    onChange?.({
      ...draft,
      sets: [
        ...draft.sets.map((x) => ({
          ...x,
          confirmed: x.confirmed ?? false,
        })),
        set,
      ],
    });
  }
  const ordered = [...draft.sets].sort(
    (a, b) =>
      Number(b.kind === "warmup") - Number(a.kind === "warmup") || a.setNumber - b.setNumber,
  );
  let work = 0,
    warmup = 0;
  return (
    <fieldset disabled={!onChange} className="min-w-0 space-y-2 fd-text-interface">
      <TrainingSetHead exercise={exercise} reference={t("setReference")} />
      {ordered.map((set) => {
        const warm = set.kind === "warmup";
        const ordinal = warm ? ++warmup : ++work;
        return (
          <TrainingSetRow
            key={set.setNumber}
            exercise={exercise}
            set={set}
            ordinal={ordinal}
            disabled={!onChange}
            onMeasure={(field, value) => updateSetMeasure(set, field, value)}
            onToggle={() => toggleSetConfirmation(set, Date.now())}
            reference={
              <TrainingSetPrevious
                exercise={exercise}
                kind={warm ? "warmup" : "work"}
                ordinal={ordinal}
              />
            }
          />
        );
      })}
      <TrainingSetAdd disabled={draft.sets.length >= 100} onAdd={addSet} />
    </fieldset>
  );
}
