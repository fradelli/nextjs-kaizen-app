"use client";

import { useTranslations } from "next-intl";

import { TrainingSetRow } from "@/features/training/ui/components/training-set-row/training-set-row";
import { trainingSetUnitKey } from "@/features/training/ui/components/training-set-row/training-set-row.utils";
import { emptyRunSet } from "@/features/training/ui/components/workout-run-editor/workout-run-editor.utils";
import { formatSetTarget, readSetTarget } from "../../workout-exercises.utils";
import { WorkoutSetInput } from "../workout-set-input/workout-set-input";
import type { WorkoutPlannedSetProps } from "./workout-planned-set.types";

/** A set before the workout starts: the same row, whose fields hold the prescription. */
export function WorkoutPlannedSet({
  position: { set, index, ordinal },
  exercise,
  marker,
  reference,
  readOnly,
  disabled,
  onEdit,
}: WorkoutPlannedSetProps) {
  const t = useTranslations("training");
  const { dose, loadApplicable, loadUnit } = exercise;
  const name = t(set.kind === "warmup" ? "warmupSet" : "setNumber", { number: ordinal });
  return (
    <TrainingSetRow
      exercise={exercise}
      set={emptyRunSet(index + 1, set.kind)}
      ordinal={ordinal}
      marker={marker}
      reference={reference}
      fields={{
        load: (
          <WorkoutSetInput
            label={`${name} ${t("load", { unit: loadUnit ?? "kg" })}`}
            kind="decimal"
            optional
            value={loadApplicable ? (set.loadKg ?? "") : ""}
            readOnly={readOnly}
            disabled={disabled || !loadApplicable}
            onCommit={(value) => onEdit({ ...set, loadKg: value || null })}
          />
        ),
        measures: (
          <>
            <WorkoutSetInput
              label={`${name} ${t(trainingSetUnitKey(dose.unit))}`}
              kind="target"
              value={formatSetTarget(set)}
              readOnly={readOnly}
              disabled={disabled}
              onCommit={(value) => onEdit({ ...set, ...readSetTarget(value) })}
            />
            {dose.unit === "distance_time" ? (
              <WorkoutSetInput
                label={`${name} ${t("seconds")}`}
                kind="integer"
                value={String(set.durationSeconds ?? "")}
                readOnly={readOnly}
                disabled={disabled}
                onCommit={(value) => onEdit({ ...set, durationSeconds: Number(value) })}
              />
            ) : null}
          </>
        ),
      }}
    />
  );
}
