"use client";

import { useTranslations } from "next-intl";

import { ExercisePriorityIndicator } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/components/exercise-priority-indicator/exercise-priority-indicator";
import { trainingExerciseStyles as styles } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise.styles";
import { trainingSetUnitKey } from "@/features/training/ui/components/training-set-row/training-set-row.utils";
import { countedSets, formatRange } from "../../workout-exercises.utils";
import { WorkoutRestField } from "../workout-rest-field/workout-rest-field";
import type { WorkoutExerciseSummaryProps } from "./workout-exercise-summary.types";

/** The facts under the name of an exercise: sets, dose, rest, priority, progress, and block. */
export function WorkoutExerciseSummary({
  item,
  exercise,
  finished,
  state,
  disabled,
  onRest,
}: WorkoutExerciseSummaryProps) {
  const t = useTranslations("training");
  const tEditor = useTranslations("programEditor");
  const sets = countedSets(item.sets);
  const dose = formatRange(sets.flatMap((set) => [set.targetMinimum, set.targetMaximum]));
  const rest = formatRange(sets.flatMap((set) => set.restSeconds ?? []));
  const restText = rest ? t("restSeconds", { seconds: rest }) : tEditor("noRest");
  return (
    <>
      <dl className={styles.metadata}>
        {finished ? null : (
          <>
            <div>
              <dt className={styles.screenReaderOnly}>{t("prescribedSets")}</dt>
              <dd>{t("setCount", { count: item.sets.length })}</dd>
            </div>
            {dose ? (
              <div>
                <dt className={styles.screenReaderOnly}>{t("prescribedDose")}</dt>
                <dd>
                  {dose} {t(trainingSetUnitKey(exercise.dose.unit)).toLocaleLowerCase()}
                </dd>
              </div>
            ) : null}
            {sets.length ? (
              <div>
                <dt className={styles.screenReaderOnly}>{t("rest")}</dt>
                <dd>
                  {disabled ? restText : <WorkoutRestField value={rest ?? ""} onChange={onRest} />}
                </dd>
              </div>
            ) : null}
          </>
        )}
        {exercise.priorityLevel ? (
          <div>
            <dt className={styles.screenReaderOnly}>{t("priority")}</dt>
            <dd>
              <ExercisePriorityIndicator level={exercise.priorityLevel} />
            </dd>
          </div>
        ) : null}
      </dl>
      <p className="text-xs text-muted-foreground">{state}</p>
      {exercise.block?.mode === "alternating" ? (
        <p className={styles.prescription}>
          {t("block", {
            ordinal: exercise.block.ordinal,
            position: exercise.block.position === 1 ? "A" : "B",
          })}
        </p>
      ) : null}
    </>
  );
}
