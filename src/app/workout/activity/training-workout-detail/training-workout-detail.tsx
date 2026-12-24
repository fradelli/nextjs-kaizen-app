import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { resolveTrainingDayDate } from "@/features/training/application/resolve-training-day-date";
import { queryFixedWorkspaceTrainingDayPage } from "@/features/training/data/training-queries";
import { TrainingInlineActivityCard } from "@/features/training/ui/components/training-day-page/components/training-activity-card/training-activity-card";
import {
  addTrainingActivityAction,
  controlTrainingActivityAction,
  deleteTrainingActivityAction,
  saveTrainingActivityExerciseAction,
  updateTrainingActivityAction,
} from "../../training-actions";
import type { TrainingWorkoutDetailRouteProps } from "./training-workout-detail.types";

/** Load the workout of the route, without the overlay: each route decides where back leads. */
export async function loadTrainingWorkoutDetail({
  params,
  searchParams,
}: TrainingWorkoutDetailRouteProps): Promise<Readonly<{ civilDate: string; detail: ReactNode }>> {
  const [{ occurrenceKey }, { date, start }] = await Promise.all([params, searchParams]);
  const resolution = resolveTrainingDayDate({ rawDate: date });
  if (resolution.status !== "valid") notFound();
  const result = await queryFixedWorkspaceTrainingDayPage(resolution.civilDate);
  if (result.status !== "ready") notFound();
  const activity = result.day.activities.find((item) => item.id === occurrenceKey);
  if (!activity || (!activity.structured && !activity.preparationSession)) notFound();
  return {
    civilDate: resolution.civilDate,
    detail: (
      <section className="mx-auto max-w-3xl space-y-6 p-4">
        <TrainingInlineActivityCard
          dedicated
          autoStart={start === "1"}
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
      </section>
    ),
  };
}
