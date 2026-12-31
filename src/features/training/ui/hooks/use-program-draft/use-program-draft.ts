"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type {
  TrainingPlanComposition,
  TrainingPlanWorkout,
} from "@/features/training/domain/training-plan-composition.types";
import type { ProgramEditorNoticeState } from "@/features/training/ui/components/program-editor/components/program-editor-notice/program-editor-notice.types";
import {
  draftKey,
  readDraft,
  sameComposition,
} from "@/features/training/ui/components/program-editor/program-editor.utils";
import type { UseProgramDraftInput } from "./use-program-draft.types";

const empty: TrainingPlanComposition = { name: "", workouts: [] };

/**
 * The working copy of a program, kept in the browser until a save publishes it. The program
 * editor and a workout that has not started edit the same copy.
 */
export function useProgramDraft({
  snapshot,
  catalog: initialCatalog,
  save,
  activity,
  lock,
  onSaved,
}: UseProgramDraftInput) {
  const [planId] = useState(() => snapshot?.planId ?? crypto.randomUUID());
  const [base, setBase] = useState(() => ({
    revision: snapshot?.revision ?? null,
    composition: snapshot?.composition ?? empty,
    planVersionId: snapshot?.planVersionId ?? null,
  }));
  const [composition, setComposition] = useState<TrainingPlanComposition>(base.composition);
  const [catalog, setCatalog] = useState<readonly CatalogOption[]>(initialCatalog);
  const [notice, setNotice] = useState<ProgramEditorNoticeState>(null);
  const [pending, startSaving] = useTransition();
  const idempotencyKey = useRef(crypto.randomUUID());
  // The working copy at this instant: a title saves on blur, right before the click that caused it.
  const latest = useRef(composition);
  const locked = (snapshot?.runLocked ?? lock?.runLocked) === true;
  const resumeHref = snapshot?.resumeHref ?? lock?.resumeHref ?? null;
  const draftId = snapshot?.planId ?? "new";
  const dirty = !sameComposition(composition, base.composition);

  useEffect(() => {
    const draft = readDraft(window.localStorage, draftId);
    if (draft && !sameComposition(draft.composition, base.composition))
      queueMicrotask(() =>
        setNotice({ kind: "draft", stale: draft.baseRevision !== (snapshot?.revision ?? null) }),
      );
    // Reads the stored draft once, when the editor opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // The page brought a newer revision, such as one a running workout saved. Unsaved changes stay.
    if (!snapshot || dirty || base.revision === null || snapshot.revision <= base.revision) return;
    queueMicrotask(() => {
      latest.current = snapshot.composition;
      setBase({
        revision: snapshot.revision,
        composition: snapshot.composition,
        planVersionId: snapshot.planVersionId,
      });
      setComposition(snapshot.composition);
      addToCatalog(initialCatalog);
    });
  }, [snapshot, dirty, base.revision, initialCatalog]);

  useEffect(() => {
    if (locked || !dirty) return;
    window.localStorage.setItem(
      draftKey(draftId),
      JSON.stringify({ baseRevision: base.revision, composition }),
    );
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [composition, dirty, draftId, base.revision, locked]);

  function addToCatalog(added: readonly CatalogOption[]) {
    setCatalog((current) => {
      const known = new Set(current.map((item) => item.exerciseId));
      const missing = added.filter((item) => !known.has(item.exerciseId));
      return missing.length ? [...current, ...missing] : current;
    });
  }

  function change(update: (current: TrainingPlanComposition) => TrainingPlanComposition) {
    const next = update(latest.current);
    if (next === latest.current) return;
    // A different working copy is a different save.
    idempotencyKey.current = crypto.randomUUID();
    latest.current = next;
    setComposition(next);
    setNotice((current) => (current?.kind === "saved" ? null : current));
  }

  function setWorkouts(
    update: (workouts: readonly TrainingPlanWorkout[]) => readonly TrainingPlanWorkout[],
  ) {
    change((current) => {
      const workouts = update(current.workouts);
      return workouts === current.workouts ? current : { ...current, workouts };
    });
  }

  return {
    composition,
    catalog,
    planId,
    planVersionId: base.planVersionId,
    revision: base.revision,
    saved: base.revision !== null,
    dirty,
    locked,
    resumeHref,
    pending,
    notice,
    addToCatalog,
    change,
    setWorkouts,
    updateWorkout(id: string, next: Partial<TrainingPlanWorkout>) {
      setWorkouts((workouts) =>
        workouts.map((item) => (item.id === id ? { ...item, ...next } : item)),
      );
    },
    /** The name the server accepted outside a save, such as during a workout. */
    acceptWorkoutName(id: string, name: string) {
      const rename = (current: TrainingPlanComposition) => ({
        ...current,
        workouts: current.workouts.map((item) => (item.id === id ? { ...item, name } : item)),
      });
      setBase((current) => ({ ...current, composition: rename(current.composition) }));
      change(rename);
    },
    /** The working copy at this instant, for an event that follows a save on blur. */
    readLatest: () => latest.current,
    isDirtyNow: () => !sameComposition(latest.current, base.composition),
    isWorkoutDirty: (id: string) => workoutChanged(composition, base.composition, id),
    isWorkoutDirtyNow: (id: string) => workoutChanged(latest.current, base.composition, id),
    /** Whether a save already has this workout. */
    hasSavedWorkout: (id: string) => base.composition.workouts.some((item) => item.id === id),
    /** Saves the working copy, then says whether the save was accepted. */
    submit(onEnd?: (saved: boolean) => void) {
      startSaving(async () => {
        const composition = latest.current;
        const result = await save({
          planId,
          expectedRevision: base.revision,
          idempotencyKey: idempotencyKey.current,
          composition,
          ...(activity ? { activity } : {}),
        });
        if (result.status === "saved") {
          window.localStorage.removeItem(draftKey(draftId));
          idempotencyKey.current = crypto.randomUUID();
          setBase({ revision: result.revision, composition, planVersionId: result.planVersionId });
          setNotice({ kind: "saved" });
          onSaved(result);
          onEnd?.(true);
          return;
        }
        // Every refusal keeps what the person typed.
        if (result.status === "conflict") setNotice({ kind: "conflict" });
        else if (result.status === "invalid")
          setNotice({ kind: "invalid", count: result.issues.length });
        else if (result.status === "active_plan") setNotice({ kind: "locked" });
        else setNotice({ kind: "error" });
        onEnd?.(false);
      });
    },
    /** Goes back to the last save: one workout, or the whole program. */
    discardChanges(workoutId?: string) {
      const before = base.composition;
      const current = latest.current;
      const saved = before.workouts.find((item) => item.id === workoutId);
      const next = !workoutId
        ? before
        : {
            ...current,
            workouts: saved
              ? current.workouts.map((item) => (item.id === workoutId ? saved : item))
              : current.workouts.filter((item) => item.id !== workoutId),
          };
      change(() => next);
      if (sameComposition(next, before)) window.localStorage.removeItem(draftKey(draftId));
      setNotice(null);
    },
    restoreDraft() {
      const draft = readDraft(window.localStorage, draftId);
      if (draft) change(() => draft.composition);
      setNotice(null);
    },
    discardDraft() {
      window.localStorage.removeItem(draftKey(draftId));
      setNotice(null);
    },
  };
}

function workoutChanged(a: TrainingPlanComposition, b: TrainingPlanComposition, id: string) {
  const read = ({ workouts }: TrainingPlanComposition) => workouts.find((item) => item.id === id);
  return JSON.stringify(read(a)) !== JSON.stringify(read(b));
}

export type ProgramDraft = ReturnType<typeof useProgramDraft>;
