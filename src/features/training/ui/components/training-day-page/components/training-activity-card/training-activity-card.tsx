"use client";
import { WorkoutMuscleAtlas } from "@/features/training/ui/components/workout-muscle-atlas/workout-muscle-atlas";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import type { RunInput, RunResult } from "@/features/training/application/workout-run.types";
import { useWorkoutCatalog } from "@/features/training/ui/hooks/use-workout-catalog/use-workout-catalog";
import { toWorkoutSession } from "@/features/training/ui/lib/workout-session/workout-session";
import { WorkoutRunEditor } from "@/features/training/ui/components/workout-run-editor/workout-run-editor";
import { WorkoutEditActions } from "@/features/training/ui/components/workout-run-editor/components/workout-edit-actions/workout-edit-actions";
import { useWorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit";
import { UnsavedChangesDialog } from "@/features/training/ui/components/unsaved-changes-dialog/unsaved-changes-dialog";
import { WorkoutScreen } from "@/features/training/ui/components/workout-screen/workout-screen";
import { WorkoutTitle } from "@/features/training/ui/components/workout-title/workout-title";
import type { TrainingPlanAction } from "@/features/training/ui/training-action.types";
import { BackButton } from "@/components/shared/back-button/back-button";

import { ChevronUp, ChevronDown } from "lucide-react";
import Link from "next/link";
import { TrainingScheduledWorkout } from "./components/training-scheduled-workout/training-scheduled-workout";
import type { ScheduledWorkoutProgram } from "./components/training-scheduled-workout/training-scheduled-workout.types";
import { WorkoutTotals } from "./components/workout-totals/workout-totals";
import styles from "./training-activity-card.module.css";
import { TrainingRestTimer } from "../training-rest-timer/training-rest-timer";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@fradelli/ui/card";
import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import {
  isTrainingAgendaDateEditable,
  isTrainingExecutionDateEditable,
} from "@/features/training/domain/training-edit-window";
import { supportsRetrospectiveTrainingRecord } from "@/features/training/domain/training-retrospective-record.rules";

import { useTrainingActivityDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft";
import { trainingExerciseDraftKey } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { TrainingExercise } from "../training-session/components/training-exercise/training-exercise";
import { TrainingActivityControls } from "../training-activity-controls/training-activity-controls";
import { TrainingActivityDeleteForm } from "../training-activity-delete-form/training-activity-delete-form";
import { TrainingActivityEditor } from "../training-activity-editor/training-activity-editor";
import { TrainingActivityTimer } from "../training-activity-timer/training-activity-timer";
import { trainingActivityCardStyles } from "./training-activity-card.styles";
import type { TrainingActivityCardProps } from "./training-activity-card.types";

const statusLabels = {
  scheduled: "notStarted",
  in_progress: "inProgress",
  paused: "paused",
  completed: "completed",
  skipped: "skipped",
} as const;

export function TrainingActivityCard({ activity, civilDate, ...props }: TrainingActivityCardProps) {
  const t = useTranslations("training");
  if (activity.structured || activity.preparationSession) {
    return (
      <Card role="article" surface="solid" size="sm">
        <CardHeader>
          <Link
            href={`/workout/activity/${encodeURIComponent(activity.id)}?date=${encodeURIComponent(civilDate)}`}
            className={styles.agendaLink}
          >
            <CardTitle asChild>
              <h2>{activity.name}</h2>
            </CardTitle>
            <CardDescription>{activitySummary(activity, activity.status, t)}</CardDescription>
          </Link>
        </CardHeader>
      </Card>
    );
  }
  return <TrainingInlineActivityCard activity={activity} civilDate={civilDate} {...props} />;
}

export function TrainingInlineActivityCard({
  dedicated = false,
  civilDate,
  activity,
  actions,
  availablePlan = null,
  autoStart = false,
  runAction,
  program = null,
  renameWorkout,
}: TrainingActivityCardProps & {
  dedicated?: boolean;
  autoStart?: boolean;
  /** The server run of the dedicated workout; the inline card keeps a local draft only. */
  runAction?: (input: RunInput) => Promise<RunResult>;
  /** The program of the dedicated workout, edited until the workout starts. */
  program?: ScheduledWorkoutProgram | null;
  renameWorkout?: TrainingPlanAction;
}) {
  const t = useTranslations("training");
  const tRun = useTranslations("workoutRun");
  const tEditor = useTranslations("programEditor");
  const router = useRouter();
  const [discardOpen, setDiscardOpen] = useState(false);

  const execution = useTrainingActivityDraft({
    activity,
    civilDate,
    runAction: dedicated && activity.structured ? runAction : undefined,
  });
  const retrospective =
    supportsRetrospectiveTrainingRecord(activity.type, activity.hasSession) && !activity.startedAt;
  const agendaEditable = isTrainingAgendaDateEditable(civilDate);
  const executionEditable = isTrainingExecutionDateEditable(civilDate);
  const activeDraft =
    retrospective || activity.status === "completed" || activity.status === "skipped"
      ? null
      : execution.draft;
  const status = activeDraft?.status ?? activity.status;
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null);
  const expanded =
    dedicated ||
    (expandedOverride ??
      (status === "in_progress" || (Boolean(activeDraft) && status === "paused")));
  const genericPreparation = activity.preparations[0] ?? null;
  const hasPreparation = Boolean(
    activity.structured?.preparation || activity.preparationSession || genericPreparation,
  );
  const structured = activity.structured;
  const preparationOnly = Boolean(activity.preparationSession && !structured);
  const [phase, setPhase] = useState<"preparation" | "main">(
    preparationOnly || (hasPreparation && !dedicated && !retrospective) ? "preparation" : "main",
  );
  const activeSession =
    phase === "preparation"
      ? (structured?.preparation ?? activity.preparationSession)
      : structured?.main;
  const rootState =
    status === "completed"
      ? trainingActivityCardStyles.completed
      : status === "paused"
        ? trainingActivityCardStyles.paused
        : "";

  function startActivity() {
    if (!execution.start()) return;
    setPhase(preparationOnly || (hasPreparation && !dedicated) ? "preparation" : "main");
    setExpandedOverride(null);
  }

  // A start from the Plans page arrives with `start=1`: start once, then drop the parameter so a
  // reload or a later visit does not start the workout again.
  const autoStartHandled = useRef(false);
  const startFromPlans = useEffectEvent(() => {
    if (autoStartHandled.current) return;
    autoStartHandled.current = true;
    startActivity();
    const url = new URL(window.location.href);
    url.searchParams.delete("start");
    window.history.replaceState(window.history.state, "", url);
  });
  useEffect(() => {
    if (!autoStart || !execution.ready) return;
    const timeout = window.setTimeout(startFromPlans, 0);
    return () => window.clearTimeout(timeout);
  }, [autoStart, execution.ready]);

  const run = dedicated ? activeDraft?.run : undefined;
  const backHref = `/workout?date=${encodeURIComponent(civilDate)}`;
  const edit = useWorkoutRunEdit(run, () => router.push(backHref));
  const runCatalog = useWorkoutCatalog(edit.exercises);
  // A change during the workout applies to the run, so the screen reads the run once it exists.
  const main =
    run && structured
      ? toWorkoutSession(
          structured.main,
          edit.exercises ?? run.exercises,
          runCatalog.items,
          structured.main.exercises,
          program?.history,
        )
      : structured?.main;

  function renderSessionHeader(session: TrainingDaySessionDto) {
    return (
      <div className={trainingActivityCardStyles.sessionHeader}>
        <div>
          <h3 className={trainingActivityCardStyles.sessionTitle}>{session.name}</h3>
          <p className={trainingActivityCardStyles.sessionMetadata}>
            {session.targetDurationMinutes} {t("minutes")}
            {session.intensity ? ` · ${humanize(session.intensity)}` : ""}
          </p>
        </div>
        <Badge variant={session.role === "main" ? "secondary" : "info"}>
          {session.role !== "main" ? t("preparation") : t("training")}
        </Badge>
      </div>
    );
  }

  function renderSession(session: TrainingDaySessionDto, exercises?: ReactNode) {
    return (
      <section className={trainingActivityCardStyles.session}>
        {/* The workout screen names the workout above its totals. */}
        {dedicated && session.role === "main" ? null : renderSessionHeader(session)}
        <div className={trainingActivityCardStyles.exercises}>
          {exercises ??
            session.exercises.map((exercise) => (
              <TrainingExercise
                key={exercise.prescriptionId}
                exercise={exercise}
                sessionId={session.sessionId}
                activityId={activity.id}
                role={session.role}
                previewSets={
                  dedicated &&
                  !activeDraft &&
                  activity.status !== "completed" &&
                  activity.status !== "skipped"
                }
                civilDate={civilDate}
                saveExerciseAction={
                  activity.status === "completed" && executionEditable
                    ? actions.saveActivityExercise
                    : undefined
                }
                executionDraft={
                  activeDraft?.exercises[
                    trainingExerciseDraftKey(
                      session.role === "main" ? "main" : "preparation",
                      exercise.exerciseId,
                    )
                  ]
                }
                onExecutionDraftChange={
                  activeDraft && executionEditable
                    ? (value) =>
                        execution.updateExercise(
                          trainingExerciseDraftKey(
                            session.role === "main" ? "main" : "preparation",
                            exercise.exerciseId,
                          ),
                          value,
                        )
                    : undefined
                }
              />
            ))}
        </div>
      </section>
    );
  }

  const timer = (
    <TrainingActivityTimer
      activity={activity}
      draft={activeDraft}
      onPause={execution.pause}
      onResume={execution.resume}
    />
  );
  const resting = Object.entries(activeDraft?.exercises ?? {}).find(([, item]) => item.rest);
  const renderControls = (ready = true) => (
    <TrainingActivityControls
      civilDate={civilDate}
      activity={activity}
      action={actions.controlActivity}
      draft={activeDraft}
      showLabel={dedicated}
      onStart={startActivity}
      onPause={execution.pause}
      onResume={execution.resume}
      onPrepareCompletion={execution.prepareCompletion}
      executionStorageError={execution.storageError}
      onFinalized={execution.clear}
      ready={ready && execution.ready && executionEditable}
    />
  );
  const alerts = (
    <>
      {execution.reconciliation === "preserved" || execution.reconciliation === "storage_error" ? (
        <ActionMessage tone="neutral">{t("completedDraftPreserved")}</ActionMessage>
      ) : null}
      {execution.runStatus &&
      execution.runStatus !== "ok" &&
      execution.runStatus !== "dependency" ? (
        <ActionMessage tone="error">
          {execution.runStatus === "locked"
            ? tRun("run_locked")
            : execution.runStatus === "conflict"
              ? tRun("run_conflict")
              : tRun("run_invalid")}
        </ActionMessage>
      ) : null}
      {!retrospective && execution.storageError ? (
        <ActionMessage tone="error">{t("storageFull")}</ActionMessage>
      ) : null}
      {execution.ready &&
      !activeDraft &&
      (activity.status === "in_progress" || activity.status === "paused") ? (
        <ActionMessage tone="error">{t("executionRecoveryFailed")}</ActionMessage>
      ) : null}
    </>
  );
  const restTimer = (
    <>
      {resting?.[1].rest ? (
        <TrainingRestTimer
          endsAt={resting[1].rest.endsAt}
          onAdjust={(seconds) =>
            execution.updateExercise(resting[0], {
              ...resting[1],
              rest: {
                ...resting[1].rest!,
                endsAt: Math.max(Date.now(), resting[1].rest!.endsAt + seconds * 1000),
              },
            })
          }
          onSkip={() => execution.updateExercise(resting[0], { ...resting[1], rest: undefined })}
        />
      ) : null}
      {!resting && activeDraft?.run?.rest ? (
        <TrainingRestTimer
          endsAt={activeDraft.run.rest.endsAt}
          onAdjust={(seconds) =>
            execution.setRunRest({
              ...activeDraft.run!.rest!,
              endsAt: Math.max(Date.now(), activeDraft.run!.rest!.endsAt + seconds * 1000),
            })
          }
          onSkip={() => execution.setRunRest(undefined)}
        />
      ) : null}
    </>
  );

  if (dedicated) {
    const backLabel = t("backToDay");
    const planned =
      program &&
      structured &&
      !activeDraft &&
      activity.status === "scheduled" &&
      program.snapshot.composition.workouts.some((item) => item.id === structured.main.sessionId);
    if (planned)
      return (
        <TrainingScheduledWorkout
          program={program}
          activityId={activity.id}
          civilDate={civilDate}
          sessionId={structured.main.sessionId}
          warmup={structured.preparation}
          back={{
            href: backHref,
            label: backLabel,
            leavesProgram: true,
          }}
          clock={timer}
          notice={alerts}
          renderStart={renderControls}
        />
      );
    const titleId = `workout-${activity.id}-title`;
    const discard =
      runAction && activeDraft && executionEditable ? (
        <Button type="button" variant="outline" onClick={() => setDiscardOpen(true)}>
          {tRun("discard")}
        </Button>
      ) : null;
    const planVersionId = activity.planVersionId;
    return (
      <>
        <WorkoutScreen
          titleId={main ? titleId : undefined}
          back={
            <BackButton
              href={backHref}
              label={backLabel}
              onClick={(event) => {
                if (edit.askToLeave()) event.preventDefault();
              }}
            />
          }
          tools={
            runAction && run && executionEditable ? (
              <WorkoutEditActions edit={edit} finish={renderControls()} discard={discard} />
            ) : (
              <>
                {renderControls()}
                {discard}
              </>
            )
          }
          title={
            main ? (
              <WorkoutTitle
                id={titleId}
                name={main.name}
                onRename={
                  activeDraft && renameWorkout && planVersionId
                    ? async (name) => {
                        const data = new FormData();
                        data.set("planVersionId", planVersionId);
                        data.set("sessionId", main.sessionId);
                        data.set("name", name);
                        const result = await renameWorkout(data).catch(() => null);
                        if (result?.status !== "saved" && result?.status !== "unchanged")
                          return tRun("renameFailed");
                        router.refresh();
                        return null;
                      }
                    : undefined
                }
              />
            ) : null
          }
          description={
            main
              ? `${main.targetDurationMinutes} ${t("minutes")}${main.intensity ? ` · ${humanize(main.intensity)}` : ""}`
              : null
          }
          badge={<Badge variant="secondary">{t("training")}</Badge>}
          metrics={
            retrospective ? null : (
              <>
                {timer}
                {main ? <WorkoutTotals exercises={main.exercises} draft={activeDraft} /> : null}
                {execution.ready && activeDraft && main && activity.type !== "mobility" ? (
                  <WorkoutMuscleAtlas session={main} draft={activeDraft} />
                ) : null}
              </>
            )
          }
          warmup={structured?.preparation ? renderSession(structured.preparation) : null}
        >
          {alerts}
          {structured ? (
            <>
              {run && main
                ? renderSession(
                    main,
                    <WorkoutRunEditor
                      run={run}
                      edit={edit}
                      session={main}
                      catalog={runCatalog}
                      disabled={!executionEditable}
                      onEdit={execution.editRun}
                      onSetChange={execution.updateRunSet}
                      onRest={execution.setRunRest}
                      onComplete={execution.completeRunExercise}
                      onComment={execution.commentRunExercise}
                      comments={Object.fromEntries(
                        Object.values(activeDraft?.exercises ?? {})
                          .filter((item) => item.role === "main")
                          .map((item) => [item.exerciseId, item.comment]),
                      )}
                    />,
                  )
                : renderSession(structured.main)}
            </>
          ) : activeSession ? (
            renderSession(activeSession)
          ) : null}
          {restTimer}
        </WorkoutScreen>
        {edit.leaving ? (
          <UnsavedChangesDialog
            description={tEditor("unsavedRun")}
            onSave={edit.saveAndLeave}
            onDiscard={edit.discardAndLeave}
            onKeepEditing={edit.keepEditing}
          />
        ) : null}
        {discardOpen ? (
          <ConfirmDialog
            title={tRun("discardTitle")}
            description={tRun("discardDescription")}
            confirmLabel={tRun("discard")}
            cancelLabel={tRun("cancel")}
            tone="danger"
            onConfirm={() => {
              setDiscardOpen(false);
              // The program may have changed during the workout, and it opens to edit again.
              void execution.discard().then((done) => done && router.refresh());
            }}
            onClose={() => setDiscardOpen(false)}
          />
        ) : null}
      </>
    );
  }

  return (
    <article className={`${trainingActivityCardStyles.root} ${rootState}`}>
      <header className={trainingActivityCardStyles.header}>
        <div className={trainingActivityCardStyles.top}>
          <div className="min-w-0 flex-1">
            <h2 className={trainingActivityCardStyles.title}>
              <Button
                type="button"
                variant="ghost"
                className={trainingActivityCardStyles.headingToggle}
                aria-expanded={expanded}
                onClick={() => setExpandedOverride(!expanded)}
              >
                <span className="fd-text-card">{activity.name}</span>
                {expanded ? (
                  <ChevronUp size={16} aria-hidden="true" focusable="false" />
                ) : (
                  <ChevronDown size={16} aria-hidden="true" focusable="false" />
                )}
              </Button>
            </h2>
            <p className={trainingActivityCardStyles.metadata}>
              {activitySummary(activity, status, t)}
            </p>
          </div>
          <div className={trainingActivityCardStyles.tools}>
            {renderControls()}
            {agendaEditable ? (
              <TrainingActivityEditor
                civilDate={civilDate}
                activity={activity}
                availablePlan={availablePlan}
                actions={actions}
                startedLocally={Boolean(activeDraft)}
              />
            ) : null}
            {status !== "completed" && agendaEditable ? (
              <TrainingActivityDeleteForm
                civilDate={civilDate}
                activity={activity}
                action={actions.deleteActivity}
                compact
                startedLocally={Boolean(activeDraft)}
                onDeleted={execution.clear}
              />
            ) : null}
          </div>
        </div>
        {!retrospective && status !== "scheduled" ? (
          <div className="flex flex-wrap items-center gap-6">{timer}</div>
        ) : null}
      </header>

      {alerts}

      {expanded ? (
        <div className={trainingActivityCardStyles.body}>
          {!preparationOnly ? (
            <nav className={trainingActivityCardStyles.navigation} aria-label={t("trainingStage")}>
              {hasPreparation ? (
                <Button
                  type="button"
                  size="sm"
                  tone={phase === "preparation" ? "warm" : undefined}
                  variant={phase === "preparation" ? "default" : "outline"}
                  onClick={() => setPhase("preparation")}
                >
                  {t("warmup")}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                tone={phase === "main" ? "cool" : undefined}
                variant={phase === "main" ? "default" : "outline"}
                onClick={() => setPhase("main")}
              >
                {structured ? t("training") : t("activity")}
              </Button>
            </nav>
          ) : null}
          {activeSession ? (
            renderSession(activeSession)
          ) : phase === "preparation" && genericPreparation ? (
            <section className={trainingActivityCardStyles.session}>
              <div className={trainingActivityCardStyles.sessionHeader}>
                <div>
                  <h3 className={trainingActivityCardStyles.sessionTitle}>
                    {genericPreparation.name}
                  </h3>
                  <p className={trainingActivityCardStyles.sessionMetadata}>
                    {genericPreparation.plannedDurationMinutes === null
                      ? t("durationUnknown")
                      : `${genericPreparation.plannedDurationMinutes} min`}{" "}
                    {t("optionalPreparation")}
                  </p>
                </div>
              </div>
              <p className={trainingActivityCardStyles.guidance}>
                {retrospective ? t("retrospectivePreparation") : t("preparationGuidance")}
              </p>
            </section>
          ) : (
            <section className={trainingActivityCardStyles.session}>
              <div className={trainingActivityCardStyles.sessionHeader}>
                <div>
                  <h3 className={trainingActivityCardStyles.sessionTitle}>{activity.name}</h3>
                  <p className={trainingActivityCardStyles.sessionMetadata}>
                    {activity.sport ? `${activity.sport} · ` : ""}
                    {activity.plannedDurationMinutes === null
                      ? t("durationUnknown")
                      : t("plannedMinutes", { minutes: activity.plannedDurationMinutes })}
                  </p>
                </div>
                <Badge variant="secondary">{t(typeLabels[activity.type])}</Badge>
              </div>
            </section>
          )}
          {!preparationOnly ? (
            phase === "preparation" ? (
              <Button type="button" onClick={() => setPhase("main")}>
                {structured ? t("goToTraining") : t("goToActivity")}
              </Button>
            ) : hasPreparation ? (
              <Button type="button" variant="outline" onClick={() => setPhase("preparation")}>
                {t("backToWarmup")}
              </Button>
            ) : null
          ) : null}
        </div>
      ) : null}
      {restTimer}
    </article>
  );
}

function activitySummary(
  activity: TrainingActivityCardProps["activity"],
  status: keyof typeof statusLabels,
  t: ReturnType<typeof useTranslations<"training">>,
): string {
  const preparationMinutes =
    supportsRetrospectiveTrainingRecord(activity.type, activity.hasSession) && !activity.startedAt
      ? null
      : (activity.structured?.preparation?.targetDurationMinutes ??
        activity.preparationSession?.targetDurationMinutes ??
        activity.preparations[0]?.plannedDurationMinutes);
  const totalMinutes =
    activity.plannedDurationMinutes ?? activity.structured?.main.targetDurationMinutes;
  const durations =
    totalMinutes === null || totalMinutes === undefined
      ? t("durationUnknown")
      : preparationMinutes
        ? t("minutesWithWarmup", { minutes: totalMinutes, warmup: preparationMinutes })
        : `${totalMinutes} min`;
  return `${activity.plannedStartTime ?? t("timeUnknown")} · ${durations} · ${t(statusLabels[status])}`;
}

const typeLabels = {
  structured_training: "planTraining",
  sport_practice: "sportPractice",
  specific_training: "specificTraining",
  mobility: "mobility",
} as const;

function humanize(value: string): string {
  return value.replaceAll("_", " ");
}
