import { notFound } from "next/navigation";
import { connection } from "next/server";

import { queryWorkoutActivity } from "@/features/training/data/training-queries";
import { readTrainingWorkoutOrigin } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { ProgramEditor } from "@/features/training/ui/components/program-editor/program-editor";
import {
  controlTrainingActivityAction,
  saveTrainingActivityExerciseAction,
} from "../../workout/training-actions";
import {
  readWorkoutActivityAction,
  startWorkoutAction,
  updateWorkoutRun,
} from "../../workout/workout-run-actions";
import { loadProgramEditor } from "../program-editor-data";
import { renameTrainingWorkoutAction, saveTrainingPlanAction } from "../training-plan-actions";

/** A saved program opens already editable, on a working copy of the revision shown. */
export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string }>;
  searchParams: Promise<{ workout?: string | string[]; from?: string | string[] }>;
}) {
  await connection();
  const [{ planId }, { workout, from }] = await Promise.all([params, searchParams]);
  const workoutId = typeof workout === "string" ? workout : null;
  const origin = readTrainingWorkoutOrigin(from);
  const data = await loadProgramEditor(planId);
  if (!data) notFound();
  const running = data.run && (await queryWorkoutActivity(data.run));
  // The address of an earlier composition opens the current one. It does not redirect: a running
  // workout can save the program while this page is behind it, and a redirect would close it.
  return (
    <PageLayout as="article">
      <ProgramEditor
        // The editor keeps its own base revision, so a save does not close the open workout.
        key={data.snapshot.planId}
        initialWorkoutId={workoutId}
        origin={origin}
        history={data.history}
        snapshot={data.snapshot}
        catalog={data.catalog}
        // The running workout opens in its own place in the program, already running.
        running={data.run && running ? { ...running, run: data.run.recorded } : null}
        workoutActions={{
          start: startWorkoutAction,
          run: updateWorkoutRun,
          control: controlTrainingActivityAction,
          saveExercise: saveTrainingActivityExerciseAction,
          rename: renameTrainingWorkoutAction,
        }}
        readWorkout={readWorkoutActivityAction}
        save={saveTrainingPlanAction}
      />
    </PageLayout>
  );
}
