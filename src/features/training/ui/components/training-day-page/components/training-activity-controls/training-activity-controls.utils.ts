import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type { TrainingActivityExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import { isTrainingSetPerformed } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";

export function hasUnfinishedTrainingExercises(
  activity: TrainingActivityDto,
  draft?: TrainingActivityExecutionDraft | null,
): boolean {
  if (!draft) return false;
  const run = draft.run;
  // The run may have other exercises than the program; its records say what is done.
  if (run?.exercises.some((item) => !draft.exercises[`main:${item.exerciseId}`]?.completed))
    return true;
  const sessions = [
    activity.structured?.preparation ?? activity.preparationSession,
    run ? undefined : activity.structured?.main,
  ];
  return sessions.some((session) =>
    session?.exercises.some((exercise) => {
      const recorded = draft.exercises[`${session.role}:${exercise.exerciseId}`];
      return (
        !recorded?.completed ||
        (session.role === "main" &&
          recorded.sets.some(
            (set) => !isTrainingSetPerformed(set, exercise.dose, exercise.loadApplicable),
          ))
      );
    }),
  );
}
