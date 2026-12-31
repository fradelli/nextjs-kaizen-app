import { notFound } from "next/navigation";
import { connection } from "next/server";

import { queryTodayScheduledTrainingStarts } from "@/features/training/data/training-queries";
import { readTrainingWorkoutOrigin } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { startTrainingWorkoutAction } from "../training-start-actions";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { ProgramEditor } from "@/features/training/ui/components/program-editor/program-editor";
import { loadProgramEditor } from "../program-editor-data";
import { saveTrainingPlanAction } from "../training-plan-actions";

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
  if (!data?.snapshot) notFound();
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
        startAction={startTrainingWorkoutAction}
        scheduledStarts={data.snapshot.active ? await queryTodayScheduledTrainingStarts() : {}}
        save={saveTrainingPlanAction}
      />
    </PageLayout>
  );
}
