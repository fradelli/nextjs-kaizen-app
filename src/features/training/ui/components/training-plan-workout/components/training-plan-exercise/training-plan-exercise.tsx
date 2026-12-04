import { useTranslations } from "next-intl";

import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingPlanExerciseStyles } from "./training-plan-exercise.styles";
import type { TrainingPlanExerciseProps } from "./training-plan-exercise.types";

export function TrainingPlanExercise({ exercise }: TrainingPlanExerciseProps) {
  const t = useTranslations("training");
  const tPlans = useTranslations("plans");
  const titleId = `training-plan-exercise-${exercise.prescriptionId}`;
  const blockLabel =
    exercise.block?.mode === "alternating"
      ? t("block", {
          ordinal: exercise.block.ordinal,
          position: exercise.block.position === 1 ? "A" : "B",
        })
      : exercise.blockLabel;

  return (
    <article className={trainingPlanExerciseStyles.root} aria-labelledby={titleId}>
      <h3 id={titleId} className={trainingPlanExerciseStyles.title}>
        {formatTrainingDisplayText(exercise.name)}
      </h3>
      <dl className={trainingPlanExerciseStyles.metadata}>
        {blockLabel ? (
          <div>
            <dt className={trainingPlanExerciseStyles.screenReaderOnly}>{tPlans("block")}</dt>
            <dd>{blockLabel}</dd>
          </div>
        ) : null}
        <div>
          <dt className={trainingPlanExerciseStyles.screenReaderOnly}>{t("prescribedSets")}</dt>
          <dd>{t("setCount", { count: exercise.prescribedSets })}</dd>
        </div>
        <div>
          <dt className={trainingPlanExerciseStyles.screenReaderOnly}>{t("prescribedDose")}</dt>
          <dd>{formatTrainingDisplayText(exercise.prescribedText)}</dd>
        </div>
        {exercise.restSeconds === null ? null : (
          <div>
            <dt className={trainingPlanExerciseStyles.screenReaderOnly}>{t("rest")}</dt>
            <dd>{t("restSeconds", { seconds: exercise.restSeconds })}</dd>
          </div>
        )}
        {exercise.notes ? (
          <div className={trainingPlanExerciseStyles.notesItem}>
            <dt className={trainingPlanExerciseStyles.screenReaderOnly}>{tPlans("notes")}</dt>
            <dd className={trainingPlanExerciseStyles.notes}>{exercise.notes}</dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}
