import { notFound } from "next/navigation";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { resolveTrainingDayDate } from "@/features/training/application/resolve-training-day-date";
import { queryFixedWorkspaceTrainingDayPage } from "@/features/training/data/training-queries";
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
import { updateWorkoutRun } from "../../workout-run-actions";

/** The page of one workout: planned, in progress, or completed. */
export default async function TrainingDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ occurrenceKey: string }>;
  searchParams: Promise<{ date?: string | string[]; start?: string | string[] }>;
}>) {
  const [{ occurrenceKey }, { date, start }] = await Promise.all([params, searchParams]);
  const resolution = resolveTrainingDayDate({ rawDate: date });
  if (resolution.status !== "valid") notFound();
  const result = await queryFixedWorkspaceTrainingDayPage(resolution.civilDate);
  if (result.status !== "ready") notFound();
  const activity = result.day.activities.find((item) => item.id === occurrenceKey);
  if (!activity || (!activity.structured && !activity.preparationSession)) notFound();
  // Until it starts, the workout is edited in its program.
  const editable =
    activity.status === "scheduled" && activity.structured && activity.planVersionId
      ? await loadProgramEditor(activity.planVersionId)
      : null;
  return (
    <PageLayout>
      <TrainingInlineActivityCard
        dedicated
        autoStart={start === "1"}
        runAction={updateWorkoutRun}
        renameWorkout={renameTrainingWorkoutAction}
        program={
          editable?.snapshot
            ? {
                snapshot: editable.snapshot,
                catalog: editable.catalog,
                history: editable.history,
                save: saveTrainingPlanAction,
              }
            : null
        }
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
    </PageLayout>
  );
}
