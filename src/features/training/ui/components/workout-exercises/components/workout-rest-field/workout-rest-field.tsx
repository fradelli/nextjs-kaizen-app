"use client";

import { useTranslations } from "next-intl";

import { trainingPlanLimits } from "@/features/training/domain/training-plan-composition.rules";
import { workoutExercisesStyles as styles } from "../../workout-exercises.styles";
import { WorkoutSetInput } from "../workout-set-input/workout-set-input";
import type { WorkoutRestFieldProps } from "./workout-rest-field.types";

/** The rest of an exercise in seconds, typed where the header shows it. Empty or zero is no rest. */
export function WorkoutRestField({ value, onChange }: WorkoutRestFieldProps) {
  const t = useTranslations("programEditor");
  return (
    <span className={styles.rest}>
      <span aria-hidden>{t("restField")}</span>
      <span className={styles.restInput}>
        <WorkoutSetInput
          label={t("editRest")}
          kind="integer"
          optional
          value={value}
          disabled={false}
          onCommit={(typed) => {
            const seconds = Number(typed);
            if (seconds <= trainingPlanLimits.restSeconds) onChange(seconds || null);
          }}
        />
      </span>
      <span aria-hidden>{t("restUnit")}</span>
    </span>
  );
}
