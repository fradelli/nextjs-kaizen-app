"use client";

import { Badge } from "@fradelli/ui/badge";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { ProgramEditorNotices } from "@/features/training/ui/components/program-editor/components/program-editor-notices/program-editor-notices";
import { WorkoutTotals } from "@/features/training/ui/components/training-day-page/components/training-activity-card/components/workout-totals/workout-totals";
import { TrainingDuration } from "@/features/training/ui/components/training-duration/training-duration";
import { UnsavedChangesDialog } from "@/features/training/ui/components/unsaved-changes-dialog/unsaved-changes-dialog";
import { WorkoutExercises } from "@/features/training/ui/components/workout-exercises/workout-exercises";
import { WorkoutMuscleAtlas } from "@/features/training/ui/components/workout-muscle-atlas/workout-muscle-atlas";
import { WorkoutEditActions } from "@/features/training/ui/components/workout-run-editor/components/workout-edit-actions/workout-edit-actions";
import { WorkoutScreen } from "@/features/training/ui/components/workout-screen/workout-screen";
import { WorkoutTitle } from "@/features/training/ui/components/workout-title/workout-title";
import { WorkoutWarmup } from "@/features/training/ui/components/workout-warmup/workout-warmup";
import {
  plannedExecution,
  toWorkoutSession,
} from "@/features/training/ui/lib/workout-session/workout-session";
import type { WorkoutPlanProps } from "./workout-plan.types";

/**
 * A workout that is not running, on the workout screen. A saved workout opens to read, with "Start"
 * and "Edit"; a new one opens in the edit. Its fields, totals, and muscle map show what is planned.
 */
export function WorkoutPlan({
  ref,
  program,
  workout,
  history,
  back,
  start,
  warmup = null,
  clock,
  created = false,
  hideResume,
  notice,
}: WorkoutPlanProps) {
  const t = useTranslations("programEditor");
  const tTraining = useTranslations("training");
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [editRequested, setEditRequested] = useState(false);
  const isNew = !program.hasSavedWorkout(workout.id);
  // Changes that wait for a save, such as a restored draft, are always in the edit.
  const editing = !program.locked && (editRequested || program.isWorkoutDirty(workout.id));
  const leave = () => {
    if (back.onBack) back.onBack();
    else router.push(back.href);
  };
  const hasChanges = () =>
    back.leavesProgram ? program.isDirtyNow() : program.isWorkoutDirtyNow(workout.id);
  const save = (onSaved?: () => void) =>
    program.submit((saved) => {
      setLeaving(false);
      if (!saved) return;
      setEditRequested(false);
      onSaved?.();
    });
  const titleId = "workout-plan-title";
  const session = toWorkoutSession(
    { ...workout, sessionId: workout.id },
    workout.exercises,
    program.catalog,
    [],
    history,
  );
  const planned = plannedExecution(session, workout.exercises);
  return (
    <WorkoutScreen
      ref={ref}
      titleId={titleId}
      back={
        <BackButton
          href={back.href}
          label={back.label}
          onClick={(event) => {
            if (hasChanges()) {
              event.preventDefault();
              setLeaving(true);
            } else if (back.onBack) {
              event.preventDefault();
              back.onBack();
            }
          }}
        />
      }
      tools={
        <WorkoutEditActions
          edit={{
            editing,
            start: () => setEditRequested(true),
            save: () => (program.isDirtyNow() ? save() : setEditRequested(false)),
            close: () => {
              // Canceling a new workout loses all of it.
              if (isNew) return setLeaving(true);
              program.discardChanges(workout.id);
              setEditRequested(false);
            },
          }}
          pending={program.pending}
          disabled={program.locked}
          finish={start}
        />
      }
      title={
        <WorkoutTitle
          id={titleId}
          name={workout.name}
          initiallyEditing={created}
          onRename={
            editing
              ? async (name) => {
                  program.updateWorkout(workout.id, { name });
                  return null;
                }
              : undefined
          }
        />
      }
      description={`${workout.targetDurationMinutes} ${tTraining("minutes")}`}
      badge={
        <Badge variant={workout.role === "main" ? "secondary" : "info"}>
          {tTraining(workout.role === "main" ? "training" : "preparation")}
        </Badge>
      }
      metrics={
        <>
          {clock ?? <TrainingDuration seconds={0} label={tTraining("activeTime")} />}
          <WorkoutTotals planned exercises={session.exercises} draft={planned} />
          <WorkoutMuscleAtlas planned session={session} draft={planned} />
        </>
      }
      warmup={warmup ? <WorkoutWarmup session={warmup} /> : null}
    >
      <ProgramEditorNotices program={program} hideResume={hideResume} />
      {notice}
      <WorkoutExercises
        exercises={workout.exercises}
        session={session}
        catalog={program.catalog}
        readOnly={!editing}
        disabled={program.locked}
        onChange={(exercises, added) => {
          program.addToCatalog(added);
          program.updateWorkout(workout.id, { exercises });
        }}
      />
      {leaving ? (
        <UnsavedChangesDialog
          description={t(isNew ? "unsavedNewWorkout" : "unsavedWorkout")}
          pending={program.pending}
          onSave={() =>
            save(() => {
              // The first save of a program already goes to its page.
              if (program.saved || back.leavesProgram) leave();
            })
          }
          onDiscard={() => {
            setLeaving(false);
            program.discardChanges(back.leavesProgram ? undefined : workout.id);
            setEditRequested(false);
            leave();
          }}
          onKeepEditing={() => setLeaving(false)}
        />
      ) : null}
    </WorkoutScreen>
  );
}
