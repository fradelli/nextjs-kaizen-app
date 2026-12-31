"use client";

import { useRouter } from "next/navigation";

import { WorkoutPlan } from "@/features/training/ui/components/workout-plan/workout-plan";
import { useProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";
import type { TrainingScheduledWorkoutProps } from "./training-scheduled-workout.types";

/** A scheduled workout before it starts: editing it changes its program, for the next ones too. */
export function TrainingScheduledWorkout({
  program: { snapshot, catalog, history, save },
  activityId,
  civilDate,
  sessionId,
  warmup,
  back,
  clock,
  notice,
  renderStart,
}: TrainingScheduledWorkoutProps) {
  const router = useRouter();
  const program = useProgramDraft({
    snapshot,
    catalog,
    save,
    activity: { activityId, civilDate },
    onSaved: () => router.refresh(),
  });
  const workout = program.composition.workouts.find((item) => item.id === sessionId);
  if (!workout) return null;
  // A run of this very workout, left by another device, resumes here.
  const own = program.resumeHref?.includes(encodeURIComponent(activityId)) ?? false;
  return (
    <WorkoutPlan
      program={program}
      workout={workout}
      history={history}
      back={back}
      start={renderStart(
        !program.dirty &&
          !program.pending &&
          workout.exercises.length > 0 &&
          (!program.locked || own),
      )}
      warmup={warmup}
      clock={clock}
      hideResume={own}
      notice={notice}
    />
  );
}
