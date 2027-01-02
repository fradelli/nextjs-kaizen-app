import { notFound } from "next/navigation";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { resolveTrainingDayDate } from "@/features/training/application/resolve-training-day-date";
import {
  queryActivityWorkout,
  queryFixedWorkspaceTrainingDayPage,
} from "@/features/training/data/training-queries";
import { ScheduledWorkout } from "@/features/training/ui/components/scheduled-workout/scheduled-workout";
import { TrainingInlineActivityCard } from "@/features/training/ui/components/training-day-page/components/training-activity-card/training-activity-card";
import { loadProgramEditor } from "@/app/programs/program-editor-data";
import {
  renameTrainingWorkoutAction,
  saveTrainingPlanAction,
} from "@/app/programs/training-plan-actions";
import {
  addTrainingActivityAction,
  controlTrainingActivityAction,
  deleteTrainingActivityAction,
  saveTrainingActivityExerciseAction,
  updateTrainingActivityAction,
} from "../../training-actions";
import { startWorkoutAction, updateWorkoutRun } from "../../workout-run-actions";

/** The page of one workout: planned, in progress, or completed. */
export default async function TrainingDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ occurrenceKey: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}>) {
  const [{ occurrenceKey }, { date }] = await Promise.all([params, searchParams]);
  const resolution = resolveTrainingDayDate({ rawDate: date });
  if (resolution.status !== "valid") notFound();
  const result = await queryFixedWorkspaceTrainingDayPage(resolution.civilDate);
  if (result.status !== "ready") notFound();
  const activity = result.day.activities.find((item) => item.id === occurrenceKey);
  if (!activity || (!activity.structured && !activity.preparationSession)) notFound();
  // Until it ends, the workout follows its program; then it keeps the composition it ended with.
  const editable =
    activity.status === "scheduled" && activity.structured && activity.planVersionId
      ? await loadProgramEditor(activity.planVersionId)
      : null;
  const planned = editable?.snapshot.composition.workouts.find(
    (item) => item.id === activity.structured?.main.sessionId,
  );
  const workout = planned ?? (await queryActivityWorkout(activity));
  return (
    <PageLayout>
      {workout ? (
        <ScheduledWorkout
          activity={activity}
          civilDate={resolution.civilDate}
          workout={workout}
          program={planned && editable ? editable : null}
          run={editable?.run?.activityId === activity.id ? editable.run.recorded : null}
          save={saveTrainingPlanAction}
          actions={{
            start: startWorkoutAction,
            run: updateWorkoutRun,
            control: controlTrainingActivityAction,
            saveExercise: saveTrainingActivityExerciseAction,
            rename: renameTrainingWorkoutAction,
          }}
        />
      ) : (
        <TrainingInlineActivityCard
          dedicated
          activity={activity}
          civilDate={resolution.civilDate}
          availablePlan={"availablePlan" in result.day ? result.day.availablePlan : null}
          actions={{
            addActivity: addTrainingActivityAction,
            updateActivity: updateTrainingActivityAction,
            controlActivity: controlTrainingActivityAction,
            saveActivityExercise: saveTrainingActivityExerciseAction,
            deleteActivity: deleteTrainingActivityAction,
          }}
        />
      )}
    </PageLayout>
  );
}
