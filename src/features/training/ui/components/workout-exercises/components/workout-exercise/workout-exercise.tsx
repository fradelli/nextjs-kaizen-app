"use client";

import { Card, CardTitle } from "@fradelli/ui/card";
import { Switch } from "@fradelli/ui/switch";
import { CopyPlus, Replace, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import type { TrainingPlanSet } from "@/features/training/domain/training-plan-composition.types";
import { trainingPlanLimits } from "@/features/training/domain/training-plan-composition.rules";
import { SortableList } from "@/features/training/ui/components/sortable-list/sortable-list";
import { SortableRow } from "@/features/training/ui/components/sortable-row/sortable-row";
import { trainingExerciseStyles } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise.styles";
import {
  trainingExerciseStatus,
  trainingExerciseStatusLabels,
} from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise.utils";
import { TrainingExerciseComment } from "@/features/training/ui/components/training-exercise-comment/training-exercise-comment";
import { TrainingExerciseReference } from "@/features/training/ui/components/training-exercise-reference/training-exercise-reference";
import { TrainingSetAdd } from "@/features/training/ui/components/training-set-add/training-set-add";
import { TrainingSetHead } from "@/features/training/ui/components/training-set-head/training-set-head";
import { TrainingSetPrevious } from "@/features/training/ui/components/training-set-previous/training-set-previous";
import { TrainingSetRow } from "@/features/training/ui/components/training-set-row/training-set-row";
import { workoutExercisesStyles as styles } from "../../workout-exercises.styles";
import type { WorkoutSetPosition } from "../../workout-exercises.types";
import { formatSetTarget, makeSet, moveItem, withRest } from "../../workout-exercises.utils";
import { WorkoutExerciseSummary } from "../workout-exercise-summary/workout-exercise-summary";
import { WorkoutPlannedSet } from "../workout-planned-set/workout-planned-set";
import { WorkoutSetMenu } from "../workout-set-menu/workout-set-menu";
import { WorkoutSetTools } from "../workout-set-tools/workout-set-tools";
import type { WorkoutExerciseProps } from "./workout-exercise.types";

/** One exercise of a workout, in the card of the workout screen. */
export function WorkoutExercise({
  item,
  index,
  exercise,
  option,
  record,
  footer,
  readOnly,
  disabled,
  onMove,
  onChange,
  onReplace,
  onDuplicate,
  onRemove,
}: WorkoutExerciseProps) {
  const t = useTranslations("programEditor");
  const tTraining = useTranslations("training");
  const [removing, setRemoving] = useState<WorkoutSetPosition | null>(null);
  const { name } = exercise;
  const titleId = `${item.id}-title`;
  const finished = record?.finished(item) ?? false;
  // A workout moves only while it is edited.
  const fixed = readOnly || Boolean(record && !record.editing);
  const editing = !disabled && !fixed;
  // An edit opens every exercise, because a finished one can change too.
  const collapsed = finished && !editing;
  const { performed, status } = trainingExerciseStatus(
    exercise,
    record ? item.sets.map((_, setIndex) => record.set(item, setIndex)) : [],
    finished,
  );

  const moveSet = (from: number, to: number) => {
    const sets = moveItem(item.sets, from, to);
    if (sets !== item.sets)
      onChange({ ...item, sets }, { kind: "moveSet", setId: item.sets[from]!.id });
  };

  const addSet = (kind: "work" | "warmup") => {
    if (!option) return;
    const model = item.sets.findLast((set) => set.kind === kind) ?? item.sets.at(-1);
    const set = { ...makeSet(option, model), kind };
    // A warm-up goes after the other warm-ups, before the work sets.
    const at =
      kind === "work"
        ? item.sets.length
        : item.sets.findLastIndex((other) => other.kind === "warmup") + 1;
    onChange({ ...item, sets: item.sets.toSpliced(at, 0, set) }, { kind: "addSet", setId: set.id });
  };

  const editSet = (next: TrainingPlanSet) =>
    onChange(
      { ...item, sets: item.sets.map((other) => (other.id === next.id ? next : other)) },
      { kind: "editSet", setId: next.id },
    );

  const removeSet = (id: string) =>
    onChange(
      { ...item, sets: item.sets.filter((other) => other.id !== id) },
      { kind: "removeSet", setId: id },
    );

  const rows = item.sets.map((set, setIndex): WorkoutSetPosition => ({
    exercise: item,
    set,
    index: setIndex,
    ordinal: item.sets.slice(0, setIndex + 1).filter((other) => other.kind === set.kind).length,
  }));
  const setName = ({ set, ordinal }: WorkoutSetPosition) =>
    tTraining(set.kind === "warmup" ? "warmupSet" : "setNumber", { number: ordinal });

  return (
    <SortableRow
      id={item.id}
      index={index}
      name={name}
      fixed={fixed}
      disabled={disabled}
      onMove={onMove}
    >
      {(handle) => (
        <Card role="article" surface="solid" size="sm" aria-labelledby={titleId}>
          <div className={`${styles.header} ${trainingExerciseStyles.status[status]}`}>
            {handle}
            <div className={styles.heading}>
              <CardTitle asChild>
                <h3 id={titleId} tabIndex={-1}>
                  {name}
                </h3>
              </CardTitle>
              <WorkoutExerciseSummary
                item={item}
                exercise={exercise}
                finished={collapsed}
                state={`${tTraining(trainingExerciseStatusLabels[status])} · ${performed}/${item.sets.length}`}
                disabled={!editing}
                onRest={(rest) => onChange(withRest(item, rest), { kind: "editRest" })}
              />
            </div>
            {record ? (
              <Switch
                className="shrink-0"
                checked={finished}
                disabled={record.disabled}
                onClick={() => record.onFinish(item, !finished)}
                aria-label={tTraining(finished ? "reopenExercise" : "completeExercise")}
              />
            ) : null}
            {editing ? (
              <MoreActionsMenu
                label={t("moreActions", { name })}
                items={[
                  {
                    key: "replace",
                    label: t("replace"),
                    icon: <Replace aria-hidden />,
                    onSelect: onReplace,
                  },
                  {
                    key: "duplicate",
                    label: t("duplicateWithOther"),
                    icon: <CopyPlus aria-hidden />,
                    onSelect: onDuplicate,
                  },
                  {
                    key: "remove",
                    label: t("remove"),
                    icon: <Trash2 aria-hidden />,
                    destructive: true,
                    onSelect: onRemove,
                  },
                ]}
              />
            ) : null}
          </div>
          {collapsed ? null : (
            <>
              <div className={styles.tools}>
                <TrainingExerciseReference exercise={exercise} />
                {record ? (
                  <TrainingExerciseComment
                    comment={record.comment(item)}
                    disabled={record.disabled}
                    onSave={(comment) => record.onComment(item, comment)}
                  />
                ) : readOnly ? null : (
                  <TrainingExerciseComment
                    comment={item.notes ?? ""}
                    description={t("programNote")}
                    maxLength={trainingPlanLimits.notesLength}
                    disabled={disabled}
                    onSave={(typed) => {
                      const notes = typed.trim() || null;
                      if (notes !== item.notes) onChange({ ...item, notes }, { kind: "notes" });
                    }}
                  />
                )}
              </div>
              {rows.length ? (
                <div className={styles.table}>
                  <div className={editing ? styles.editingHead : undefined}>
                    <TrainingSetHead exercise={exercise} reference={tTraining("setReference")} />
                  </div>
                  <SortableList onMove={moveSet}>
                    <ol className={styles.sets} aria-label={t("setsLabel", { name })}>
                      {rows.map((row) => {
                        const warmup = row.set.kind === "warmup";
                        const reference = (
                          <TrainingSetPrevious
                            exercise={exercise}
                            kind={row.set.kind}
                            ordinal={row.ordinal}
                          />
                        );
                        return (
                          <SortableRow
                            key={row.set.id}
                            id={row.set.id}
                            index={row.index}
                            name={setName(row)}
                            fixed={fixed}
                            disabled={disabled}
                            handleLabel={t("setOptions", { name: setName(row) })}
                            handleContent={
                              <span className={warmup ? "text-status-warning" : undefined}>
                                {warmup ? "W" : row.ordinal}
                              </span>
                            }
                            menu={
                              <WorkoutSetMenu
                                kind={row.set.kind}
                                onKind={(kind) => editSet({ ...row.set, kind })}
                              />
                            }
                            onMove={moveSet}
                          >
                            {(marker) => {
                              const fields = record ? (
                                <TrainingSetRow
                                  exercise={exercise}
                                  set={{
                                    ...record.set(item, row.index),
                                    setNumber: row.index + 1,
                                    kind: row.set.kind,
                                  }}
                                  ordinal={row.ordinal}
                                  marker={marker}
                                  reference={reference}
                                  placeholders={{
                                    loadKg: row.set.loadKg ?? undefined,
                                    measure: formatSetTarget(row.set),
                                    durationSeconds: row.set.durationSeconds?.toString(),
                                  }}
                                  disabled={record.disabled}
                                  onMeasure={(field, value) => record.onMeasure(row, field, value)}
                                  onToggle={() => record.onToggle(row)}
                                />
                              ) : (
                                <WorkoutPlannedSet
                                  position={row}
                                  exercise={exercise}
                                  marker={marker}
                                  reference={reference}
                                  readOnly={readOnly}
                                  disabled={disabled}
                                  onEdit={editSet}
                                />
                              );
                              return (
                                <WorkoutSetTools
                                  name={setName(row)}
                                  onRemove={
                                    editing
                                      ? () =>
                                          record?.set(item, row.index).confirmed
                                            ? setRemoving(row)
                                            : removeSet(row.set.id)
                                      : undefined
                                  }
                                >
                                  {fields}
                                </WorkoutSetTools>
                              );
                            }}
                          </SortableRow>
                        );
                      })}
                    </ol>
                  </SortableList>
                </div>
              ) : null}
              {readOnly ? null : (
                <TrainingSetAdd
                  disabled={
                    disabled || !option || item.sets.length >= trainingPlanLimits.setsPerExercise
                  }
                  onAdd={addSet}
                />
              )}
            </>
          )}
          {footer}
          {removing ? (
            <ConfirmDialog
              title={t("removeSetTitle", { name: setName(removing) })}
              description={t("removeSetDescription")}
              confirmLabel={t("remove")}
              cancelLabel={t("cancel")}
              tone="danger"
              onConfirm={() => {
                removeSet(removing.set.id);
                setRemoving(null);
              }}
              onClose={() => setRemoving(null)}
            />
          ) : null}
        </Card>
      )}
    </SortableRow>
  );
}
