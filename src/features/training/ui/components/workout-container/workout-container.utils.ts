import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import type { WorkoutRecord } from "@/features/training/ui/components/workout-exercises/workout-exercises.types";
import {
  initialTrainingExerciseDraft,
  trainingExerciseDraftKey,
} from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { emptyRunSet } from "@/features/training/ui/lib/workout-run-sets/workout-run-sets";
import type { WorkoutMoment } from "./workout-container.types";

/** The one value that says what the screen shows. */
export function workoutMoment(state: {
  completed: boolean;
  running: boolean;
  editing: boolean;
}): WorkoutMoment {
  if (state.completed) return "completed";
  if (state.running) return state.editing ? "editingRun" : "running";
  return state.editing ? "editing" : "reading";
}

const ignore = () => undefined;

/** What a completed workout recorded, for the same cards, totals, and muscle map. */
export function readCompletedWorkout(workout: TrainingPlanWorkout, main: TrainingDaySessionDto) {
  // Both list the exercises in the order of the workout; the IDs are of different records.
  const exercises = new Map(
    workout.exercises.map((item, index) => [item.id, main.exercises[index]]),
  );
  const drafts = new Map(
    main.exercises.map((exercise) => [
      exercise,
      initialTrainingExerciseDraft(main.sessionId, "main", exercise),
    ]),
  );
  const draftOf = (id: string) => {
    const exercise = exercises.get(id);
    return exercise && drafts.get(exercise);
  };
  const record: WorkoutRecord = {
    disabled: true,
    editing: false,
    finished: (item) => draftOf(item.id)?.completed ?? false,
    set: (item, index) =>
      draftOf(item.id)?.sets[index] ?? emptyRunSet(index + 1, item.sets[index]!.kind),
    comment: (item) => draftOf(item.id)?.comment ?? "",
    onFinish: ignore,
    onMeasure: ignore,
    onToggle: ignore,
    onComment: ignore,
  };
  return {
    record,
    exerciseOf: (id: string) => exercises.get(id),
    draft: {
      exercises: Object.fromEntries(
        [...drafts.values()].map((draft) => [
          trainingExerciseDraftKey("main", draft.exerciseId),
          draft,
        ]),
      ),
    },
  };
}
