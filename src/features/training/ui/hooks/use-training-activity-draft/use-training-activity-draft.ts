"use client";
import { useTranslations } from "next-intl";

import { useEffect, useRef, useState } from "react";
import { reconcileCompletedTrainingDraft } from "./reconcile-completed-training-draft";
import { isTrainingExecutionDateEditable } from "@/features/training/domain/training-edit-window";

import type {
  RunInput,
  RunResult,
  RunStep,
} from "@/features/training/application/workout-run.types";
import {
  remapRunSets,
  runSetKey,
  emptyRunSet,
} from "@/features/training/ui/components/workout-run-editor/workout-run-editor.utils";
import type { TrainingSetDraft } from "../use-training-exercise-draft/use-training-exercise-draft.types";
import type {
  TrainingRunDraft,
  TrainingDraftReconciliation,
  TrainingActivityExecutionDraft,
  TrainingExerciseExecutionDraft,
  UseTrainingActivityDraftInput,
} from "./use-training-activity-draft.types";
import {
  isTrainingActivityDraft,
  readStoredTrainingActivityDraft,
  resumePersistedTrainingActivityDraft,
  startTrainingActivityDraft,
  trainingActivityDraftKey,
} from "./use-training-activity-draft.utils";

import {
  TRAINING_ACTIVITY_DRAFT_EVENT,
  TRAINING_ACTIVITY_DRAFT_PREFIX,
} from "./use-training-activity-draft.constants";

export function useTrainingActivityDraft({
  activity,
  civilDate,
  runAction,
}: UseTrainingActivityDraftInput) {
  const t = useTranslations("training");
  const [runStatus, setRunStatus] = useState<RunResult["status"] | null>(null);

  const key = trainingActivityDraftKey(civilDate, activity.id);
  const terminal = activity.status === "completed" || activity.status === "skipped";
  const [draft, setDraft] = useState<TrainingActivityExecutionDraft | null>(null);
  const currentDraft = useRef<TrainingActivityExecutionDraft | null>(null);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [reconciliation, setReconciliation] = useState<TrainingDraftReconciliation>("none");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (activity.status === "completed" || activity.status === "skipped") {
        setReconciliation(reconcileCompletedTrainingDraft(activity, civilDate));
        currentDraft.current = null;
        setDraft(null);
        setReady(true);
        return;
      }
      try {
        const stored = window.localStorage.getItem(key);
        if (stored) {
          const parsed: unknown = JSON.parse(stored);
          if (
            isTrainingActivityDraft(parsed, activity.id, civilDate) &&
            parsed.expectedRevision === activity.revision
          ) {
            currentDraft.current = parsed;
            setDraft(parsed);
          } else {
            currentDraft.current = resumePersistedTrainingActivityDraft(activity, civilDate);
            setDraft(currentDraft.current);
          }
        } else {
          currentDraft.current = resumePersistedTrainingActivityDraft(activity, civilDate);
          setDraft(currentDraft.current);
        }
      } catch {
        currentDraft.current = resumePersistedTrainingActivityDraft(activity, civilDate);
        setDraft(currentDraft.current);
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [activity, civilDate, key]);

  useEffect(() => {
    function updateFromAnotherCard(event: Event) {
      const detail = (
        event as CustomEvent<{ key: string; draft: TrainingActivityExecutionDraft | null }>
      ).detail;
      if (
        detail?.key === key &&
        (detail.draft === null ||
          (activity.status !== "completed" && activity.status !== "skipped"))
      ) {
        currentDraft.current = detail.draft;
        setDraft(detail.draft);
      }
    }
    function updateFromAnotherTab(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return;
      if (activity.status === "completed" || activity.status === "skipped") return;
      try {
        const raw = event.key === null ? window.localStorage.getItem(key) : event.newValue;
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        if (
          parsed === null ||
          (isTrainingActivityDraft(parsed, activity.id, civilDate) &&
            parsed.expectedRevision === activity.revision)
        ) {
          currentDraft.current = parsed;
          setDraft(parsed);
        }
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
  }, [key, activity.id, activity.revision, activity.status, civilDate]);

  useEffect(() => {
    function protectUnstoredExecution(event: BeforeUnloadEvent) {
      if (storageError && currentDraft.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", protectUnstoredExecution);
    return () => window.removeEventListener("beforeunload", protectUnstoredExecution);
  }, [storageError]);

  // A draft of another revision is not resumed, but it still holds the sets the person typed.
  function confirmDraftReplacement(): boolean {
    try {
      if (!readStoredTrainingActivityDraft(window.localStorage, civilDate, activity.id))
        return true;
    } catch {
      setStorageError(true);
      return false;
    }
    return window.confirm(`${t("discardWorkoutQuestion")}\n\n${t("discardWorkoutDescription")}`);
  }

  function pauseOtherActivity(): boolean {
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

  function publishDraft(next: TrainingActivityExecutionDraft | null): boolean {
    if (next?.run && activity.structured)
      next = withRunActuals(next, activity.structured.main.sessionId);
    currentDraft.current = next;
    setDraft(next);
    try {
      if (next) window.localStorage.setItem(key, JSON.stringify(next));
      else window.localStorage.removeItem(key);
      window.dispatchEvent(
        new CustomEvent(TRAINING_ACTIVITY_DRAFT_EVENT, { detail: { key, draft: next } }),
      );
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }

  function pauseAt(completionRequestedAt: string) {
    const current = currentDraft.current;
    if (terminal || !current || !isTrainingExecutionDateEditable(civilDate)) return null;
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
    if (!runAction || !current) return Promise.resolve(null);
    return runAction({
      activityId: activity.id,
      civilDate,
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
    if (terminal || !isTrainingExecutionDateEditable(civilDate) || !current?.run) return;
    publishDraft({ ...current, run: update(current.run) });
  }

  return {
    draft,
    ready,
    storageError,
    reconciliation,
    runStatus,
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
      if (terminal || !isTrainingExecutionDateEditable(civilDate) || !current || !record) return;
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
      if (runAction && currentDraft.current) {
        const result = await callRun("discard");
        if (result?.status !== "ok") return false;
      }
      publishDraft(null);
      return true;
    },
    start() {
      if (terminal || !ready || !isTrainingExecutionDateEditable(civilDate)) return false;
      if (currentDraft.current) return true;
      if (!confirmDraftReplacement()) return false;
      if (!pauseOtherActivity()) return false;
      const next = startTrainingActivityDraft(activity, civilDate, new Date().toISOString());
      // Do not start a new clock when its recovery copy cannot be written.
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        setStorageError(true);
        return false;
      }
      publishDraft(next);
      if (runAction) {
        void callRun("start").then((result) => {
          if (result?.status === "locked" && currentDraft.current === next) publishDraft(null);
        });
      }
      return true;
    },
    pause() {
      const wasRunning = currentDraft.current?.status === "in_progress";
      if (pauseAt(new Date().toISOString()) && wasRunning) void callRun("pause");
    },
    prepareCompletion() {
      return pauseAt(new Date().toISOString());
    },
    resume() {
      const current = currentDraft.current;
      if (terminal || !isTrainingExecutionDateEditable(civilDate) || current?.status !== "paused")
        return;
      if (!pauseOtherActivity()) return;
      publishDraft({
        ...current,
        status: "in_progress",
        intervals: [...current.intervals, { startedAt: new Date().toISOString(), endedAt: null }],
      });
      void callRun("resume");
    },
    updateExercise(exerciseKey: string, exercise: TrainingExerciseExecutionDraft) {
      const current = currentDraft.current;
      if (terminal || !isTrainingExecutionDateEditable(civilDate) || !current) return;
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
