"use client";

import { useMemo, useState } from "react";

import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type { WorkoutActivityDto } from "@/features/training/application/workout-activity.types";
import { readTrainingClock } from "@/features/training/domain/training-edit-window";
import { WorkoutContainer } from "@/features/training/ui/components/workout-container/workout-container";
import { toWorkoutSession } from "@/features/training/ui/lib/workout-session/workout-session";
import type { TrainingFormAction } from "@/features/training/ui/training-action.types";
import type { ProgramWorkoutProps } from "./program-workout.types";
import { plannedActivity } from "./program-workout.utils";

/** A workout inside its program, which also runs here: a start gives it an activity. */
export function ProgramWorkout({
  ref,
  program,
  workout,
  history,
  running,
  back,
  actions,
  readWorkout,
  canStart,
  created,
  notice,
}: ProgramWorkoutProps) {
  const { composition, catalog } = program;
  const [today] = useState(() => readTrainingClock(new Date()).civilDate);
  // The workout this screen ended, which the address of the program does not name.
  const [ended, setEnded] = useState<WorkoutActivityDto | null>(null);
  const warmup = composition.workouts.find(
    (item) => item.role === "preparation" && workout.preparationIds.includes(item.id),
  );
  const planned = useMemo((): TrainingActivityDto => {
    const session = (item: typeof workout) =>
      toWorkoutSession({ ...item, sessionId: item.id }, item.exercises, catalog, [], history);
    return plannedActivity(
      session(workout),
      workout.role === "main" && warmup ? session(warmup) : null,
    );
  }, [workout, warmup, catalog, history]);

  const read = async (input: Parameters<typeof readWorkout>[0]) => {
    // Without an answer, the screen keeps what this device recorded.
    const recorded = await readWorkout(input).catch(() => null);
    if (recorded) setEnded(recorded);
  };
  const reading =
    (action: TrainingFormAction): TrainingFormAction =>
    async (previous, formData) => {
      const result = await action(previous, formData);
      if (result.status === "saved" && ended)
        void read({ activityId: ended.activity.id, civilDate: ended.civilDate });
      return result;
    };

  const recorded = ended ?? running;
  return (
    <WorkoutContainer
      ref={ref}
      activity={recorded?.activity ?? planned}
      civilDate={recorded?.civilDate ?? today}
      workout={ended?.workout ?? workout}
      program={program}
      history={history}
      back={back}
      actions={{
        ...actions,
        control: reading(actions.control),
        saveExercise: reading(actions.saveExercise),
      }}
      canStart={canStart}
      run={running?.run ?? null}
      created={created}
      notice={notice}
      onFinished={(activity) => void read(activity)}
    />
  );
}
