"use client";
import { useTranslations } from "next-intl";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { reconcileCompletedTrainingDraft } from "./reconcile-completed-training-draft";
import {
  isTrainingExecutionDateEditable,
  readTrainingClock,
} from "@/features/training/domain/training-edit-window";
import { createTrainingDraftId } from "@/features/training/ui/lib/training-draft-id";

import type {
  RunInput,
  RunResult,
  RunStep,
} from "@/features/training/application/workout-run.types";
import {
  remapRunSets,
  runSetKey,
  emptyRunSet,
} from "@/features/training/ui/lib/workout-run-sets/workout-run-sets";
import type { TrainingSetDraft } from "../use-training-exercise-draft/use-training-exercise-draft.types";
import type {
  TrainingRunDraft,
  TrainingDraftReconciliation,
  TrainingActivityExecutionDraft,
  TrainingExerciseExecutionDraft,
  UseTrainingActivityDraftInput,
  WorkoutStartIssue,
} from "./use-training-activity-draft.types";
import type { WorkoutStartResult } from "@/features/training/application/workout-activity.types";
import {
  discardRecordedRun,
  isTrainingActivityDraft,
  readStoredTrainingActivityDraft,
  resumePersistedTrainingActivityDraft,
  resumeRecordedRun,
  startTrainingActivityDraft,
  trainingActivityDraftKey,
  withLocalRun,
  withOlderRun,
  withRecordedStart,
} from "./use-training-activity-draft.utils";
import { findWorkoutDraft } from "./find-workout-draft";

import {
  TRAINING_ACTIVITY_DRAFT_EVENT,
  TRAINING_ACTIVITY_DRAFT_PREFIX,
} from "./use-training-activity-draft.constants";

/** How long a start waits for the server before the screen says it is only on this device. */
const SLOW_START_MS = 4000;
/** A server that failed without a lost connection gives no event, so the start goes again by itself. */
const START_RETRY_MS = 15_000;

export function useTrainingActivityDraft({
  activity,
  civilDate,
  runAction,
  workout,
  startAction,
  recordedRun = null,
}: UseTrainingActivityDraftInput) {
  const t = useTranslations("training");
  const [runStatus, setRunStatus] = useState<RunResult["status"] | null>(null);

  const terminal = activity.status === "completed" || activity.status === "skipped";
  const [draft, setDraft] = useState<TrainingActivityExecutionDraft | null>(null);
  const currentDraft = useRef<TrainingActivityExecutionDraft | null>(null);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const unstored = useRef(false);
  // The run this screen ended, which the page still shows until it refreshes.
  const endedRun = useRef<string | null>(null);
  const [reconciliation, setReconciliation] = useState<TrainingDraftReconciliation>("none");
  const [startIssue, setStartIssue] = useState<WorkoutStartIssue | null>(null);
  const confirming = useRef<Promise<boolean> | null>(null);
  // A start may move the draft to the activity that was already on the schedule.
  const keyOf = useCallback(
    (item: TrainingActivityExecutionDraft | null) =>
      item
        ? trainingActivityDraftKey(item.civilDate, item.activityId)
        : trainingActivityDraftKey(civilDate, activity.id),
    [activity.id, civilDate],
  );

  /** What this device has of the workout, or what an older build recorded on the server. */
  const readDraft = useEffectEvent((): TrainingActivityExecutionDraft | null => {
    let found: TrainingActivityExecutionDraft | null = null;
    let stored: TrainingActivityExecutionDraft | null = null;
    try {
      stored = activity.id
        ? readStoredTrainingActivityDraft(window.localStorage, civilDate, activity.id)
        : null;
      // The server has not recorded a pending start, so its revision does not matter yet.
      if (stored && (stored.start || stored.expectedRevision === activity.revision)) found = stored;
      else if (!stored && workout) {
        const other = findWorkoutDraft(window.localStorage, workout);
        // The program opens its workout under any activity; the schedule, only a start still to
        // be recorded, which belongs to the activity of that day.
        if (other && !activity.id) found = other;
        else if (other?.start && other.civilDate === civilDate) {
          found = {
            ...other,
            activityId: activity.id,
            expectedRevision: activity.revision,
            start: { planRevision: other.start.planRevision },
          };
          store(found, other);
        }
      }
    } catch {
      /* Without storage, only an execution of the server can resume. */
    }
    found ??= resumePersistedTrainingActivityDraft(activity, civilDate);
    // A stored draft that does not resume still has the sets of the person, so nothing replaces it.
    if (!found && !stored && workout && recordedRun && recordedRun.startedAt !== endedRun.current)
      found = resumeRecordedRun(activity, civilDate, workout, recordedRun);
    return found && workout && startAction ? withOlderRun(found, workout) : found;
  });

  const follow = useEffectEvent((key: string, next: TrainingActivityExecutionDraft | null) => {
    const current = currentDraft.current;
    if (key !== keyOf(current)) {
      // Another tab may have started, or moved, the workout this page shows.
      if (current || !next || !workout || activity.id || terminal) return;
      next = readDraft();
    } else if (next === null && workout && !activity.id) next = readDraft();
    else if (next && terminal) return;
    currentDraft.current = next;
    setDraft(next);
  });

  const confirmPending = useEffectEvent(() => confirmStart());

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (activity.status === "completed" || activity.status === "skipped") {
        setReconciliation(reconcileCompletedTrainingDraft(activity, civilDate));
        currentDraft.current = null;
        setDraft(null);
        setReady(true);
        return;
      }
      const found = readDraft();
      // What could not be stored lives only here, so an empty storage does not replace it.
      if (found || !unstored.current) {
        currentDraft.current = found;
        setDraft(found);
      }
      setReady(true);
      void confirmPending();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [activity, civilDate]);

  useEffect(() => {
    function updateFromAnotherCard(event: Event) {
      const { key, draft } = (
        event as CustomEvent<{ key: string; draft: TrainingActivityExecutionDraft | null }>
      ).detail;
      follow(key, draft);
    }
    function updateFromAnotherTab(event: StorageEvent) {
      try {
        const key = event.key ?? keyOf(currentDraft.current);
        const raw = event.key === null ? window.localStorage.getItem(key) : event.newValue;
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        const current = currentDraft.current;
        if (
          !terminal &&
          (parsed === null ||
            isTrainingActivityDraft(
              parsed,
              current?.activityId ?? activity.id,
              current?.civilDate ?? civilDate,
            ))
        )
          follow(key, parsed);
      } catch {
        /* Keep the current execution when another tab writes invalid data. */
      }
    }
    window.addEventListener("storage", updateFromAnotherTab);
    window.addEventListener(TRAINING_ACTIVITY_DRAFT_EVENT, updateFromAnotherCard);
    return () => {
      window.removeEventListener(TRAINING_ACTIVITY_DRAFT_EVENT, updateFromAnotherCard);
      window.removeEventListener("storage", updateFromAnotherTab);
    };
  }, [activity.id, civilDate, keyOf, terminal]);

  const unreachable = startIssue?.kind === "unreachable";
  useEffect(() => {
    // The connection came back, or the person did.
    const retry = () => {
      if (document.visibilityState === "visible") void confirmPending();
    };
    const timer = unreachable ? window.setInterval(retry, START_RETRY_MS) : undefined;
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [unreachable]);

  useEffect(() => {
    function protectUnstoredExecution(event: BeforeUnloadEvent) {
      if (storageError && currentDraft.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", protectUnstoredExecution);
    return () => window.removeEventListener("beforeunload", protectUnstoredExecution);
  }, [storageError]);

  // A draft of another revision is not resumed, but it still holds the sets the person typed.
  function confirmDraftReplacement(date: string, activityId: string): boolean {
    try {
      if (!readStoredTrainingActivityDraft(window.localStorage, date, activityId)) return true;
    } catch {
      failStorage();
      return false;
    }
    return window.confirm(`${t("discardWorkoutQuestion")}\n\n${t("discardWorkoutDescription")}`);
  }

  function pauseOtherActivity(): boolean {
    const key = keyOf(currentDraft.current);
    try {
      for (let index = 0; index < window.localStorage.length; index++) {
        const otherKey = window.localStorage.key(index);
        if (!otherKey?.startsWith(TRAINING_ACTIVITY_DRAFT_PREFIX) || otherKey === key) continue;
        const raw = window.localStorage.getItem(otherKey);
        if (!raw) continue;
        let other: unknown;
        try {
          other = JSON.parse(raw);
        } catch {
          continue;
        }
        if (
          !other ||
          typeof other !== "object" ||
          !("activityId" in other) ||
          typeof other.activityId !== "string" ||
          !("civilDate" in other) ||
          typeof other.civilDate !== "string" ||
          !isTrainingActivityDraft(other, other.activityId, other.civilDate) ||
          other.status !== "in_progress" ||
          !isTrainingExecutionDateEditable(other.civilDate)
        )
          continue;
        const running = other;
        if (!window.confirm(t("pauseOtherActivity"))) return false;
        const now = new Date().toISOString();
        const paused: TrainingActivityExecutionDraft = {
          ...running,
          exercises: Object.fromEntries(
            Object.entries(running.exercises).map(([key, exercise]) => [
              key,
              { ...exercise, rest: undefined },
            ]),
          ),
          status: "paused",
          intervals: running.intervals.map((interval, intervalIndex) =>
            intervalIndex === running.intervals.length - 1 && interval.endedAt === null
              ? { ...interval, endedAt: now }
              : interval,
          ),
        };
        window.localStorage.setItem(otherKey, JSON.stringify(paused));
        window.dispatchEvent(
          new CustomEvent(TRAINING_ACTIVITY_DRAFT_EVENT, {
            detail: { key: otherKey, draft: paused },
          }),
        );
      }
      return true;
    } catch {
      return false;
    }
  }

  const canRecord = () =>
    isTrainingExecutionDateEditable(currentDraft.current?.civilDate ?? civilDate);

  function failStorage() {
    unstored.current = true;
    setStorageError(true);
  }

  /** Writes the draft, and removes it from the key it had before, in one step. */
  function store(
    next: TrainingActivityExecutionDraft | null,
    before: TrainingActivityExecutionDraft | null,
  ) {
    const key = keyOf(next ?? before);
    const previous = before && keyOf(before);
    const announce = (key: string, draft: TrainingActivityExecutionDraft | null) =>
      window.dispatchEvent(
        new CustomEvent(TRAINING_ACTIVITY_DRAFT_EVENT, { detail: { key, draft } }),
      );
    if (next) window.localStorage.setItem(key, JSON.stringify(next));
    else window.localStorage.removeItem(key);
    if (next && previous && previous !== key) {
      window.localStorage.removeItem(previous);
      announce(previous, null);
    }
    announce(key, next);
  }

  function publishDraft(next: TrainingActivityExecutionDraft | null): boolean {
    if (next?.run && activity.structured)
      next = withRunActuals(next, activity.structured.main.sessionId);
    const before = currentDraft.current;
    currentDraft.current = next;
    setDraft(next);
    if (!next) {
      setStartIssue(null);
      endedRun.current = recordedRun?.startedAt ?? before?.startedAt ?? null;
    }
    try {
      store(next, before);
      unstored.current = false;
      setStorageError(false);
      return true;
    } catch {
      failStorage();
      return false;
    }
  }

  /** The draft now, even when this screen closed and another one kept recording. */
  function latestDraft(sent: TrainingActivityExecutionDraft) {
    let latest = currentDraft.current;
    // The page may have moved the draft to the activity it loaded meanwhile.
    if (latest?.startedAt === sent.startedAt && keyOf(latest) !== keyOf(sent)) return latest;
    try {
      if (!unstored.current)
        latest = readStoredTrainingActivityDraft(
          window.localStorage,
          sent.civilDate,
          sent.activityId,
        );
    } catch {
      /* The copy of this screen is the only one. */
    }
    return latest?.startedAt === sent.startedAt ? latest : null;
  }

  /**
   * Records on the server a start this device already made. Answers whether the server has it;
   * until then every record stays here. `acceptProgram` starts from the program as it is now.
   */
  function confirmStart(acceptProgram = false): Promise<boolean> {
    if (!currentDraft.current?.start || !startAction) return Promise.resolve(true);
    confirming.current ??= sendStart(currentDraft.current, acceptProgram).finally(() => {
      confirming.current = null;
    });
    return confirming.current;
  }

  async function sendStart(sent: TrainingActivityExecutionDraft, acceptProgram: boolean) {
    const slow = window.setTimeout(() => setStartIssue({ kind: "unreachable" }), SLOW_START_MS);
    let result: WorkoutStartResult | null;
    try {
      result = await startAction!({
        activityId: sent.activityId,
        civilDate: sent.civilDate,
        sessionId: sent.workout!.workoutId,
        planRevision: acceptProgram ? null : sent.start!.planRevision,
        startedAt: sent.startedAt,
      });
    } catch {
      result = null;
    }
    window.clearTimeout(slow);
    const latest = latestDraft(sent);
    if (!latest) {
      // The person discarded the workout while the server was recording it.
      if (result?.status === "started" && runAction)
        await discardRecordedRun(
          { ...sent, activityId: result.activityId, civilDate: result.civilDate },
          runAction,
        );
      return false;
    }
    // Another tab already recorded it.
    if (!latest.start) return true;
    if (result?.status === "started") {
      const moves = result.activityId !== sent.activityId || result.civilDate !== sent.civilDate;
      if (moves && !confirmDraftReplacement(result.civilDate, result.activityId)) {
        setStartIssue({ kind: "replaced" });
        return false;
      }
      currentDraft.current = latest;
      publishDraft(withRecordedStart(latest, result));
      setStartIssue(null);
      if (latest.status === "paused") await callRun("pause");
      return true;
    }
    setStartIssue(
      !result || result.status === "conflict"
        ? { kind: "unreachable" }
        : result.status === "locked"
          ? { kind: "locked", resumeHref: result.resumeHref }
          : result.status === "changed"
            ? { kind: "changed" }
            : { kind: "refused", message: result.message },
    );
    return false;
  }

  function pauseAt(completionRequestedAt: string) {
    const current = currentDraft.current;
    if (terminal || !current || !canRecord()) return null;
    const paused: TrainingActivityExecutionDraft =
      current.status === "paused"
        ? current
        : {
            ...current,
            status: "paused",
            intervals: current.intervals.map((interval, index) =>
              index === current.intervals.length - 1 && interval.endedAt === null
                ? { ...interval, endedAt: completionRequestedAt }
                : interval,
            ),
          };
    publishDraft(paused);
    return { draft: currentDraft.current ?? paused, completionRequestedAt };
  }

  // The server run follows the local clock; a failed call keeps the local draft and reports it.
  function callRun(
    kind: RunInput["kind"],
    extra: Partial<RunInput> = {},
  ): Promise<RunResult | null> {
    const current = currentDraft.current;
    // The server learns the clock of a pending start when it records it.
    if (!runAction || !current || current.start) return Promise.resolve(null);
    return runAction({
      activityId: current.activityId,
      civilDate: current.civilDate,
      startedAt: current.startedAt,
      kind,
      revision: current.run?.revision,
      ...extra,
    })
      .then((result) => {
        setRunStatus(result.status);
        const latest = currentDraft.current;
        if (result.status === "ok" && latest && kind !== "discard") {
          const exercises = result.exercises ?? latest.run?.exercises ?? [];
          publishDraft({
            ...latest,
            run: {
              revision: result.revision ?? latest.run?.revision ?? 0,
              exercises,
              sets: remapRunSets(latest.run?.sets ?? {}, exercises, extra.steps),
              completed: latest.run?.completed,
              rest: latest.run?.rest,
            },
          });
        }
        return result;
      })
      .catch(() => {
        setRunStatus("invalid");
        return null;
      });
  }

  function updateRun(update: (run: TrainingRunDraft) => TrainingRunDraft) {
    const current = currentDraft.current;
    // A paused workout records nothing until it goes on.
    if (terminal || !canRecord() || !current?.run || current.status === "paused") return;
    publishDraft({ ...current, run: update(current.run) });
  }

  return {
    draft,
    ready,
    storageError,
    reconciliation,
    runStatus,
    startIssue,
    confirmStart,
    /** Apply the changes of one edit on the server; actuals of unaffected sets are kept. */
    editRun(
      steps: readonly RunStep[],
      scope: NonNullable<RunInput["scope"]>,
      includeDependencies = false,
    ) {
      return callRun("edit", { steps, scope, includeDependencies });
    },
    updateRunSet(setKey: string, set: TrainingSetDraft) {
      updateRun((run) => ({ ...run, sets: { ...run.sets, [setKey]: set } }));
    },
    /** Finishing an exercise ends its rest; its missing sets stay as they are. */
    completeRunExercise(itemId: string, completed: boolean) {
      updateRun((run) => ({
        ...run,
        completed: { ...run.completed, [itemId]: completed },
        rest: completed && run.rest?.key.startsWith(`${itemId}:`) ? undefined : run.rest,
      }));
    },
    /** A note of this workout only; the notes of the program are part of its structure. */
    commentRunExercise(exerciseId: string, comment: string) {
      const key = `main:${exerciseId}`;
      const current = currentDraft.current;
      const record = current?.exercises[key];
      if (terminal || !canRecord() || !current || !record) return;
      publishDraft({
        ...current,
        exercises: { ...current.exercises, [key]: { ...record, comment } },
      });
    },
    setRunRest(rest: TrainingRunDraft["rest"]) {
      updateRun((run) => ({ ...run, rest }));
    },
    /** Drop the run on the server and the local draft; completion clears the server itself. */
    async discard() {
      const current = currentDraft.current;
      if (current?.start) {
        publishDraft(null);
        // A start whose answer was lost may be on the server; one it never got has nothing there.
        if (runAction) await discardRecordedRun(current, runAction);
        return true;
      }
      if (runAction && current) {
        const result = await callRun("discard");
        if (result?.status !== "ok") return false;
      }
      publishDraft(null);
      return true;
    },
    start() {
      if (terminal || !ready || !canRecord()) return false;
      if (currentDraft.current) return true;
      const now = new Date();
      const created = !activity.id;
      const activityId = activity.id || createTrainingDraftId();
      const date = created ? readTrainingClock(now).civilDate : civilDate;
      if (!confirmDraftReplacement(date, activityId)) return false;
      if (!pauseOtherActivity()) return false;
      let next = startTrainingActivityDraft(
        { ...activity, id: activityId },
        date,
        now.toISOString(),
      );
      if (workout && startAction) next = withLocalRun(next, workout, created);
      // Do not start a new clock when its recovery copy cannot be written.
      try {
        window.localStorage.setItem(keyOf(next), JSON.stringify(next));
      } catch {
        failStorage();
        return false;
      }
      publishDraft(next);
      void confirmStart();
      return true;
    },
    pause() {
      const wasRunning = currentDraft.current?.status === "in_progress";
      if (pauseAt(new Date().toISOString()) && wasRunning) void callRun("pause");
    },
    /** Ends the clock; a pending start goes to the server first, which finishes the workout. */
    prepareCompletion() {
      const requestedAt = new Date().toISOString();
      if (!currentDraft.current?.start) return pauseAt(requestedAt);
      return confirmStart().then((recorded) => (recorded ? pauseAt(requestedAt) : null));
    },
    resume() {
      const current = currentDraft.current;
      if (terminal || !canRecord() || current?.status !== "paused") return;
      if (!pauseOtherActivity()) return;
      const now = new Date();
      const pausedAt = current.intervals.at(-1)?.endedAt;
      const run = current.run;
      publishDraft({
        ...current,
        status: "in_progress",
        intervals: [...current.intervals, { startedAt: now.toISOString(), endedAt: null }],
        // The rest stopped with the workout, so it goes on with the time that was left.
        run:
          run?.rest && pausedAt
            ? {
                ...run,
                rest: {
                  ...run.rest,
                  endsAt: run.rest.endsAt + now.getTime() - Date.parse(pausedAt),
                },
              }
            : run,
      });
      void callRun("resume");
    },
    updateExercise(exerciseKey: string, exercise: TrainingExerciseExecutionDraft) {
      const current = currentDraft.current;
      if (terminal || !canRecord() || !current) return;
      const exercises = { ...current.exercises };
      if (exercise.rest && exercise.rest !== exercises[exerciseKey]?.rest) {
        for (const key of Object.keys(exercises))
          exercises[key] = { ...exercises[key]!, rest: undefined };
      }
      exercises[exerciseKey] = exercise;
      publishDraft({ ...current, exercises });
    },
    clear() {
      publishDraft(null);
    },
  };
}

// The completion action reads the same exercise map as legacy and warm-up drafts.
export function withRunActuals(
  draft: TrainingActivityExecutionDraft,
  sessionId: string,
): TrainingActivityExecutionDraft {
  const run = draft.run;
  if (!run) return draft;
  const exercises = Object.fromEntries(
    Object.entries(draft.exercises).filter(([, item]) => item.role !== "main"),
  );
  for (const item of run.exercises) {
    const key = "main:" + item.exerciseId;
    const sets = item.sets.map(
      (set, index) => run.sets[runSetKey(item.id, set.id)] ?? emptyRunSet(index + 1, set.kind),
    );
    exercises[key] = {
      sessionId,
      exerciseId: item.exerciseId,
      role: "main",
      sets,
      comment: draft.exercises[key]?.comment ?? "",
      completed:
        run.completed?.[item.id] === true ||
        (sets.length > 0 && sets.every((set) => set.confirmed === true)),
    };
  }
  return { ...draft, exercises };
}
