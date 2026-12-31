import { useTranslations } from "next-intl";

import { TrainingCompletedExerciseCorrection } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/components/training-completed-exercise-correction/training-completed-exercise-correction";
import { trainingExerciseStyles } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise.styles";
import type { WorkoutCorrectionProps } from "./workout-correction.types";

/** The correction of one exercise of a completed workout, or its note when it is only to read. */
export function WorkoutCorrection({ action, exercise, ...activity }: WorkoutCorrectionProps) {
  const t = useTranslations("training");
  if (action)
    return (
      <TrainingCompletedExerciseCorrection
        key={exercise.revision ?? "new"}
        {...activity}
        exercise={exercise}
        action={action}
      />
    );
  return exercise.comment ? (
    <p className={trainingExerciseStyles.notes}>
      {t("commentText", { comment: exercise.comment })}
    </p>
  ) : null;
}
