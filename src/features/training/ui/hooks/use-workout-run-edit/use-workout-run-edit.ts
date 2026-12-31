"use client";

import { useEffect, useState } from "react";

import type { RunStep } from "@/features/training/application/workout-run.types";
import type { TrainingRunDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import type { WorkoutRunEdit } from "./use-workout-run-edit.types";
import { addRunStep } from "./use-workout-run-edit.utils";

const noSteps: readonly RunStep[] = [];

/**
 * The edit of a running workout. Its changes stay here until the person saves them together, so
 * canceling leaves the workout, and what it recorded, as they were.
 */
export function useWorkoutRunEdit(
  run: TrainingRunDraft | undefined,
  onLeave: () => void,
): WorkoutRunEdit {
  const [steps, setSteps] = useState<readonly RunStep[] | null>(null);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState<"asking" | "saving" | null>(null);
  const editing = Boolean(run && steps);
  const changed = editing && Boolean(steps?.length);
  const reset = () => {
    setSteps(null);
    setAsking(false);
    setLeaving(null);
  };
  const close = () => {
    reset();
    if (leaving === "saving") onLeave();
  };

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  return {
    editing,
    steps: steps ?? noSteps,
    exercises: (editing ? steps?.at(-1)?.next : undefined) ?? run?.exercises,
    asking: editing && asking,
    start: () => setSteps(noSteps),
    add: (step) => setSteps((current) => addRunStep(current ?? noSteps, step)),
    // Without a change there is nothing to ask.
    save: () => (steps?.length ? setAsking(true) : close()),
    keepEditing: () => {
      setAsking(false);
      setLeaving(null);
    },
    leaving: editing && leaving === "asking",
    askToLeave: () => {
      if (changed) setLeaving("asking");
      return changed;
    },
    saveAndLeave: () => {
      setLeaving("saving");
      setAsking(true);
    },
    discardAndLeave: () => {
      reset();
      onLeave();
    },
    close,
  };
}
