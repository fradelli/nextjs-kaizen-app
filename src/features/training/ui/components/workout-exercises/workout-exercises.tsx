"use client";

import { Button } from "@fradelli/ui/button";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { PageState } from "@/components/shared/page-state/page-state";
import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import { ExercisePicker } from "@/features/training/ui/components/exercise-picker/exercise-picker";
import { SortableList } from "@/components/shared/sortable-list/sortable-list";
import { WorkoutExercise } from "./components/workout-exercise/workout-exercise";
import { workoutExercisesStyles } from "./workout-exercises.styles";
import type { WorkoutChange, WorkoutExercisesProps } from "./workout-exercises.types";
import { makeExercise, moveItem } from "./workout-exercises.utils";

type Picker = Readonly<{ mode: "add" | "replace" | "duplicate"; itemId?: string }> | null;

/**
 * The exercises of one workout with their sets: the same cards serve the new, saved, and running
 * workout, and only what the fields hold differs. In the edit, an exercise moves from any place of
 * its card outside its controls and sets, and a set only by its number.
 * Fields of the prescription apply when the person leaves them, never per keystroke.
 */
export function WorkoutExercises({
  exercises,
  session,
  catalog,
  onChange,
  record,
  footer,
  readOnly = false,
  disabled = false,
}: WorkoutExercisesProps) {
  const t = useTranslations("programEditor");
  const [picker, setPicker] = useState<Picker>(null);
  const [removing, setRemoving] = useState<TrainingPlanExercise | null>(null);
  const focusTarget = useRef<string | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const details = new Map(session.exercises.map((item) => [item.prescriptionId, item]));
  const options = new Map(catalog.map((option) => [option.exerciseId, option]));

  useEffect(() => {
    const target = focusTarget.current && document.getElementById(`${focusTarget.current}-title`);
    if (!target) return;
    focusTarget.current = null;
    // A dialog that closes with this change returns focus in a microtask of its own, before this one.
    queueMicrotask(() => target.focus());
  }, [exercises, picker]);

  /** A replacement most often trains the same muscle group. */
  const mainGroupOf = (itemId?: string) => {
    const current = exercises.find((item) => item.id === itemId);
    return current && options.get(current.exerciseId)?.primaryGroups[0];
  };

  const update = (item: TrainingPlanExercise, change: Omit<WorkoutChange, "exerciseId">) =>
    onChange(
      exercises.map((current) => (current.id === item.id ? item : current)),
      [],
      { ...change, exerciseId: item.id },
    );

  const confirmPicker = (items: readonly CatalogOption[]) => {
    const request = picker;
    setPicker(null);
    if (!request || !items.length) return;
    const index = exercises.findIndex((item) => item.id === request.itemId);
    const current = exercises[index];
    if (request.mode !== "add" && !current) return;
    if (request.mode === "duplicate") {
      // Everything but the exercise stays; a copy never joins the block of its original.
      const copy = { ...makeExercise(items[0]!, current), block: null };
      focusTarget.current = copy.id;
      onChange(exercises.toSpliced(index + 1, 0, copy), items, {
        kind: "addExercise",
        exerciseId: copy.id,
      });
      return;
    }
    if (request.mode === "replace" && current) {
      const replaceId = current.id;
      focusTarget.current = replaceId;
      // Replacing keeps the prescribed sets and the logical item.
      const replaced = { ...makeExercise(items[0]!, current), id: replaceId };
      onChange(
        exercises.map((item) => (item.id === replaceId ? replaced : item)),
        items,
        { kind: "replaceExercise", exerciseId: replaceId },
      );
      return;
    }
    const added = items.map((option) => makeExercise(option));
    focusTarget.current = added[0]!.id;
    onChange([...exercises, ...added], items, { kind: "addExercise", exerciseId: added[0]!.id });
  };

  const moveExercise = (from: number, to: number) => {
    const next = moveItem(exercises, from, to);
    if (next !== exercises)
      onChange(next, [], { kind: "moveExercise", exerciseId: exercises[from]!.id });
  };

  const remove = (item: TrainingPlanExercise) =>
    onChange(
      exercises.filter((current) => current.id !== item.id),
      [],
      { kind: "removeExercise", exerciseId: item.id },
    );

  return (
    <div className={workoutExercisesStyles.root}>
      {exercises.length === 0 ? (
        <PageState
          titleId="workout-no-exercises"
          title={t("emptyWorkoutTitle")}
          description={t("emptyWorkout")}
        />
      ) : (
        <SortableList count={exercises.length} onMove={moveExercise}>
          <ol className={workoutExercisesStyles.list} aria-label={t("exercisesLabel")}>
            {exercises.map((item, index) => (
              <WorkoutExercise
                key={item.id}
                item={item}
                index={index}
                option={options.get(item.exerciseId)}
                exercise={details.get(item.id)!}
                record={record}
                footer={footer?.(item)}
                readOnly={readOnly}
                disabled={disabled}
                onChange={update}
                onReplace={() => setPicker({ mode: "replace", itemId: item.id })}
                onDuplicate={() => setPicker({ mode: "duplicate", itemId: item.id })}
                onRemove={() => (item.sets.length ? setRemoving(item) : remove(item))}
              />
            ))}
          </ol>
        </SortableList>
      )}
      {readOnly || (record && !record.editing) ? null : (
        <Button
          ref={addRef}
          type="button"
          tone="general"
          disabled={disabled}
          onClick={() => setPicker({ mode: "add" })}
        >
          <Plus aria-hidden />
          {t("addExercise")}
        </Button>
      )}
      {picker ? (
        <ExercisePicker
          existingIds={exercises.map((item) => item.exerciseId)}
          mode={picker.mode}
          initialGroup={picker.mode === "replace" ? mainGroupOf(picker.itemId) : undefined}
          onConfirm={confirmPicker}
          onCancel={() => {
            focusTarget.current = picker.itemId ?? null;
            setPicker(null);
            if (!picker.itemId) addRef.current?.focus();
          }}
        />
      ) : null}
      {removing ? (
        <ConfirmDialog
          title={t("removeExerciseTitle")}
          description={t("removeExerciseDescription", { count: removing.sets.length })}
          confirmLabel={t("remove")}
          cancelLabel={t("cancel")}
          tone="danger"
          restoreFocusRef={addRef}
          onConfirm={() => {
            remove(removing);
            setRemoving(null);
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </div>
  );
}
