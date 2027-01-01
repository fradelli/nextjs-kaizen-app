"use client";

import { Badge } from "@fradelli/ui/badge";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type MouseEvent, useRef, useState } from "react";

import { ActionMessage } from "@/components/shared/action-message/action-message";
import { BackButton } from "@/components/shared/back-button/back-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import { isTrainingExecutionDateEditable } from "@/features/training/domain/training-edit-window";
import { ProgramEditorNotices } from "@/features/training/ui/components/program-editor/components/program-editor-notices/program-editor-notices";
import { WorkoutTotals } from "@/features/training/ui/components/training-day-page/components/training-activity-card/components/workout-totals/workout-totals";
import { TrainingActivityControls } from "@/features/training/ui/components/training-day-page/components/training-activity-controls/training-activity-controls";
import { TrainingActivityTimer } from "@/features/training/ui/components/training-day-page/components/training-activity-timer/training-activity-timer";
import { TrainingRestTimer } from "@/features/training/ui/components/training-day-page/components/training-rest-timer/training-rest-timer";
import { UnsavedChangesDialog } from "@/features/training/ui/components/unsaved-changes-dialog/unsaved-changes-dialog";
import { WorkoutExercises } from "@/features/training/ui/components/workout-exercises/workout-exercises";
import { WorkoutMuscleAtlas } from "@/features/training/ui/components/workout-muscle-atlas/workout-muscle-atlas";
import { WorkoutScreen } from "@/features/training/ui/components/workout-screen/workout-screen";
import { WorkoutTitle } from "@/features/training/ui/components/workout-title/workout-title";
import { WorkoutWarmup } from "@/features/training/ui/components/workout-warmup/workout-warmup";
import { useTrainingActivityDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft";
import type { TrainingActivityExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import {
  trainingActivityDraftTimerInput,
  trainingExerciseDraftKey,
} from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { useWorkoutCatalog } from "@/features/training/ui/hooks/use-workout-catalog/use-workout-catalog";
import { useWorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit";
import { useWorkoutRunRecord } from "@/features/training/ui/hooks/use-workout-run-record/use-workout-run-record";
import {
  plannedExecution,
  toWorkoutSession,
} from "@/features/training/ui/lib/workout-session/workout-session";
import { WorkoutCorrection } from "./components/workout-correction/workout-correction";
import { WorkoutEditActions } from "./components/workout-edit-actions/workout-edit-actions";
import { WorkoutRunDialogs } from "./components/workout-run-dialogs/workout-run-dialogs";
import { WorkoutStartNotice } from "./components/workout-start-notice/workout-start-notice";
import type { WorkoutContainerProps } from "./workout-container.types";
import { readCompletedWorkout, workoutMoment } from "./workout-container.utils";

const TITLE_ID = "workout-title";

/**
 * One workout from its first reading to its correction, for the program and the schedule. The
 * screen and its exercise cards stay mounted: the moment only chooses what they receive.
 */
export function WorkoutContainer({
  ref,
  activity,
  civilDate,
  workout,
  program,
  catalog: pageCatalog,
  history,
  back,
  actions,
  canStart,
  own,
  created = false,
  notice,
  onFinished,
}: WorkoutContainerProps) {
  const t = useTranslations("workoutRun");
  const tEditor = useTranslations("programEditor");
  const tTraining = useTranslations("training");
  const router = useRouter();
  // The person asked to finish a workout the server has not recorded.
  const [finishAsked, setFinishAsked] = useState(false);
  const runErrors = {
    locked: t("run_locked"),
    conflict: t("run_conflict"),
    invalid: t("run_invalid"),
  };
  const [editRequested, setEditRequested] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const [announced, setAnnounced] = useState(false);
  // What the workout ended with, until the page brings what the server recorded.
  const [ended, setEnded] = useState<TrainingActivityExecutionDraft | null>(null);

  const execution = useTrainingActivityDraft({
    activity,
    civilDate,
    runAction: actions.run,
    startAction: actions.start,
    workout:
      workout.role === "main"
        ? {
            planId: program?.planId ?? null,
            planVersionId: program?.planVersionId ?? null,
            planRevision: program?.revision ?? null,
            workoutId: workout.id,
            exercises: workout.exercises,
          }
        : undefined,
  });
  const recorded = activity.status === "completed" || activity.status === "skipped";
  const main = activity.structured?.main;
  const done = recorded && main ? readCompletedWorkout(workout, main) : null;
  const draft = recorded || ended ? null : execution.draft;
  const run = draft?.run;
  const pendingStart = Boolean(draft?.start);
  const date = (draft ?? ended)?.civilDate ?? civilDate;
  const dateEditable = isTrainingExecutionDateEditable(date);

  const leave = () => {
    if (!back.onBack?.()) router.push(back.href);
  };
  const edit = useWorkoutRunEdit(run, leave);
  // Changes that wait for a save, such as a restored draft, are always in the edit.
  const planEditing =
    program !== null && !program.locked && (editRequested || program.isWorkoutDirty(workout.id));
  const moment = workoutMoment({
    completed: recorded || ended !== null,
    running: run !== undefined,
    editing: run ? edit.editing : planEditing,
  });
  const beforeStart = moment === "reading" || moment === "editing";

  const exercises = recorded
    ? workout.exercises
    : (edit.exercises ?? ended?.run?.exercises ?? workout.exercises);
  const catalog = useWorkoutCatalog(exercises, program?.catalog ?? pageCatalog);
  const session = toWorkoutSession(
    { ...workout, sessionId: workout.id },
    exercises,
    catalog.items,
    main?.exercises,
    history,
  );
  const changes = useWorkoutRunRecord({
    draft: draft ?? ended,
    session,
    edit,
    execution,
    disabled: !run || !dateEditable,
    onCatalog: catalog.add,
  });
  const performed = done?.draft ?? draft ?? ended ?? plannedExecution(session, workout.exercises);

  const isNew = program !== null && !program.hasSavedWorkout(workout.id);
  const save = (onSaved?: () => void) =>
    program?.submit((saved) => {
      setLeaving(false);
      if (!saved) return;
      setEditRequested(false);
      onSaved?.();
    });
  const planEdit = program && {
    editing: planEditing,
    start: () => setEditRequested(true),
    save: () => (program.isDirtyNow() ? save() : setEditRequested(false)),
    close: () => {
      // Canceling a new workout loses all of it.
      if (isNew) return setLeaving(true);
      program.discardChanges(workout.id);
      setEditRequested(false);
    },
  };
  const hasPlanChanges = () =>
    program !== null &&
    (back.leavesProgram ? program.isDirtyNow() : program.isWorkoutDirtyNow(workout.id));

  function goBack(event: MouseEvent) {
    if (run ? edit.askToLeave() : hasPlanChanges()) {
      event.preventDefault();
      if (!run) setLeaving(true);
    } else if (back.onBack?.()) event.preventDefault();
  }

  function finish() {
    const last = execution.draft;
    setEnded(last);
    setAnnounced(false);
    execution.clear();
    if (last) onFinished?.({ activityId: last.activityId, civilDate: last.civilDate });
  }

  async function discard() {
    setDiscarding(false);
    setAnnounced(false);
    // Without a connection there is nothing newer to read, and a refresh would lose the page.
    const offline = pendingStart && (execution.startIssue?.kind ?? "unreachable") === "unreachable";
    // The program may have changed during the workout, and it opens to edit again.
    if ((await execution.discard()) && !offline) router.refresh();
  }

  const planVersionId = activity.planVersionId ?? program?.planVersionId;
  async function renameRunning(name: string) {
    const data = new FormData();
    data.set("planVersionId", planVersionId!);
    data.set("sessionId", workout.id);
    data.set("name", name);
    const result = await actions.rename(data).catch(() => null);
    if (result?.status !== "saved" && result?.status !== "unchanged") return t("renameFailed");
    program?.acceptWorkoutName(workout.id, name);
    router.refresh();
    return null;
  }
  async function renamePlanned(name: string) {
    program?.updateWorkout(workout.id, { name });
    return null;
  }

  const shown: TrainingActivityDto = {
    ...activity,
    ...(draft ? { id: draft.activityId, revision: draft.expectedRevision } : {}),
    ...(ended && !recorded
      ? {
          id: ended.activityId,
          status: "completed",
          startedAt: ended.startedAt,
          ...trainingActivityDraftTimerInput(ended),
        }
      : {}),
  };
  const waiting = draft !== null && execution.startIssue?.kind === "unreachable";
  async function prepareCompletion() {
    const prepared = await execution.prepareCompletion();
    setFinishAsked(prepared === null);
    return prepared;
  }
  const controls =
    workout.role === "main" ? (
      <TrainingActivityControls
        showLabel
        civilDate={date}
        activity={shown}
        action={actions.control}
        draft={draft}
        onStart={() => setAnnounced(execution.start())}
        onPause={execution.pause}
        onResume={execution.resume}
        onPrepareCompletion={pendingStart ? prepareCompletion : execution.prepareCompletion}
        executionStorageError={execution.storageError}
        onFinalized={finish}
        loading={!execution.ready || (ended !== null && !recorded)}
        ready={
          execution.ready && dateEditable && (recorded || (!ended && (Boolean(draft) || canStart)))
        }
      />
    ) : null;

  const warmup = activity.structured?.preparation;
  const runStatus = execution.runStatus;
  return (
    <WorkoutScreen
      ref={ref}
      titleId={TITLE_ID}
      back={<BackButton href={back.href} label={back.label} onClick={goBack} />}
      tools={
        <WorkoutEditActions
          edit={moment === "completed" ? null : run ? edit : planEdit}
          pending={!run && program?.pending}
          disabled={run ? pendingStart || !dateEditable : program?.locked}
          finish={controls}
          discard={
            run && dateEditable ? (
              <MoreActionsMenu
                label={tEditor("moreActions", {
                  name: workout.name || tEditor("untitledWorkout"),
                })}
                triggerRef={menuRef}
                items={[
                  {
                    key: "discard",
                    label: t("discard"),
                    icon: <Trash2 aria-hidden />,
                    destructive: true,
                    onSelect: () => setDiscarding(true),
                  },
                ]}
              />
            ) : null
          }
        />
      }
      title={
        <WorkoutTitle
          id={TITLE_ID}
          name={workout.name}
          initiallyEditing={created}
          onRename={
            moment === "editing"
              ? renamePlanned
              : run && !pendingStart && planVersionId
                ? renameRunning
                : undefined
          }
        />
      }
      // In the place of a line the header always has, so a slow server never moves the exercises.
      description={
        waiting
          ? t("startWaiting")
          : `${workout.targetDurationMinutes} ${tTraining("minutes")}${
              workout.intensity ? ` · ${workout.intensity.replaceAll("_", " ")}` : ""
            }`
      }
      badge={
        <Badge variant={workout.role === "main" ? "secondary" : "info"}>
          {tTraining(workout.role === "main" ? "training" : "preparation")}
        </Badge>
      }
      metrics={
        <>
          <TrainingActivityTimer
            activity={shown}
            draft={draft}
            onPause={execution.pause}
            onResume={execution.resume}
          />
          <WorkoutTotals planned={beforeStart} exercises={session.exercises} draft={performed} />
          <WorkoutMuscleAtlas planned={beforeStart} session={session} draft={performed} />
        </>
      }
      warmup={
        warmup ? (
          <WorkoutWarmup
            session={warmup}
            record={(exercise) => {
              const key = trainingExerciseDraftKey("preparation", exercise.exerciseId);
              return {
                activityId: shown.id,
                civilDate: date,
                saveExerciseAction:
                  activity.status === "completed" && dateEditable
                    ? actions.saveExercise
                    : undefined,
                executionDraft: draft?.exercises[key],
                onExecutionDraftChange:
                  draft && dateEditable
                    ? (value) => execution.updateExercise(key, value)
                    : undefined,
              };
            }}
          />
        ) : null
      }
    >
      <p role="status" className="sr-only">
        {waiting ? t("startWaiting") : announced && run ? t("started") : null}
      </p>
      {program && beforeStart && (execution.ready || !own) ? (
        <ProgramEditorNotices program={program} hideResume={own} />
      ) : null}
      {beforeStart ? notice : null}
      {draft && execution.startIssue && (!waiting || finishAsked) ? (
        <WorkoutStartNotice
          issue={execution.startIssue}
          onRetry={(acceptProgram) => void execution.confirmStart(acceptProgram)}
          onDiscard={() => setDiscarding(true)}
        />
      ) : null}
      {execution.reconciliation === "preserved" || execution.reconciliation === "storage_error" ? (
        <ActionMessage tone="neutral">{tTraining("completedDraftPreserved")}</ActionMessage>
      ) : null}
      {runStatus && runStatus !== "ok" && runStatus !== "dependency" ? (
        <ActionMessage tone="error">{runErrors[runStatus]}</ActionMessage>
      ) : null}
      {execution.storageError ? (
        <ActionMessage tone="error">{tTraining("storageFull")}</ActionMessage>
      ) : null}
      {execution.ready &&
      !execution.draft &&
      (activity.status === "in_progress" || activity.status === "paused") ? (
        <ActionMessage tone="error">{tTraining("executionRecoveryFailed")}</ActionMessage>
      ) : null}
      {run && (changes.error || catalog.failed) ? (
        <ActionMessage tone="error">{changes.error ?? t("catalogFailed")}</ActionMessage>
      ) : null}
      <WorkoutExercises
        exercises={exercises}
        session={session}
        catalog={catalog.items}
        record={beforeStart ? undefined : (done?.record ?? changes.record)}
        readOnly={moment === "reading" || moment === "completed"}
        disabled={
          run ? pendingStart || changes.saving || !dateEditable : (program?.locked ?? false)
        }
        footer={
          done && main
            ? (item) => {
                const exercise = done.exerciseOf(item.id);
                return exercise ? (
                  <WorkoutCorrection
                    exercise={exercise}
                    civilDate={date}
                    activityId={activity.id}
                    sessionId={main.sessionId}
                    action={
                      activity.status === "completed" && dateEditable ? actions.saveExercise : null
                    }
                  />
                ) : null;
              }
            : undefined
        }
        onChange={
          run
            ? changes.change
            : (next, added) => {
                program?.addToCatalog(added);
                program?.updateWorkout(workout.id, { exercises: next });
              }
        }
      />
      {run?.rest ? (
        <TrainingRestTimer
          endsAt={run.rest.endsAt}
          onAdjust={(seconds) =>
            execution.setRunRest({
              ...run.rest!,
              endsAt: Math.max(Date.now(), run.rest!.endsAt + seconds * 1000),
            })
          }
          onSkip={() => execution.setRunRest(undefined)}
        />
      ) : null}
      <WorkoutRunDialogs edit={edit} changes={changes} />
      {leaving ? (
        <UnsavedChangesDialog
          description={tEditor(isNew ? "unsavedNewWorkout" : "unsavedWorkout")}
          pending={program?.pending}
          onSave={() =>
            save(() => {
              // The first save of a program already goes to its page.
              if (program?.saved || back.leavesProgram) leave();
            })
          }
          onDiscard={() => {
            setLeaving(false);
            program?.discardChanges(back.leavesProgram ? undefined : workout.id);
            setEditRequested(false);
            leave();
          }}
          onKeepEditing={() => setLeaving(false)}
        />
      ) : null}
      {discarding ? (
        <ConfirmDialog
          title={t("discardTitle")}
          description={t("discardDescription")}
          confirmLabel={t("discard")}
          cancelLabel={t("cancel")}
          tone="danger"
          restoreFocusRef={menuRef}
          onConfirm={() => void discard()}
          onClose={() => setDiscarding(false)}
        />
      ) : null}
    </WorkoutScreen>
  );
}
