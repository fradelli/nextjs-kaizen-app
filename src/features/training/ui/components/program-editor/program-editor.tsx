"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { PendingButton } from "@fradelli/ui/pending-button";
import { Copy, Dumbbell, Flame, Play, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { LinkCard } from "@/components/shared/link-card/link-card";
import { Marker } from "@/components/shared/marker/marker";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { PageHeader } from "@/components/shared/page-header/page-header";
import { PageState } from "@/components/shared/page-state/page-state";
import { SectionHeader } from "@/components/shared/section-header/section-header";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import { SortableList } from "@/features/training/ui/components/sortable-list/sortable-list";
import { SortableRow } from "@/features/training/ui/components/sortable-row/sortable-row";
import {
  copyWorkout,
  moveItem,
} from "@/features/training/ui/components/workout-exercises/workout-exercises.utils";
import { WorkoutPlan } from "@/features/training/ui/components/workout-plan/workout-plan";
import { useProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";
import { TRAINING_PAGE_HREF } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { toWorkoutSession } from "@/features/training/ui/lib/workout-session/workout-session";
import { trainingWorkoutLetter } from "@/features/training/ui/lib/training-workout-letter";
import { UnsavedChangesDialog } from "../unsaved-changes-dialog/unsaved-changes-dialog";
import { TrainingWorkoutStart } from "../training-workout-start/training-workout-start";
import { EditorTitle } from "./components/editor-title/editor-title";
import { ProgramEditorNotices } from "./components/program-editor-notices/program-editor-notices";
import { programEditorStyles } from "./program-editor.styles";
import type { ProgramEditorProps } from "./program-editor.types";
import { canStart, newWorkout, readOpenWorkout, workoutHref } from "./program-editor.utils";

/**
 * The program editor: the name and ordered workouts on the first level, and one workout screen
 * for its exercises. Edits stay in a browser working copy until "Save program" publishes them.
 */
export function ProgramEditor({
  snapshot,
  catalog,
  save,
  startAction,
  scheduledStarts,
  lock,
  history = [],
  initialWorkoutId = null,
  origin = "plan",
}: ProgramEditorProps) {
  const t = useTranslations("programEditor");
  const tPlans = useTranslations("plans");
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(initialWorkoutId);
  // The workout just added, whose suggested name opens selected, as a new program in the list.
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState<TrainingPlanWorkout | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const viewRef = useRef<HTMLElement>(null);
  const shownId = useRef(openId);
  const pushed = useRef(false);
  const program = useProgramDraft({
    snapshot,
    catalog,
    save,
    lock,
    onSaved: ({ planVersionId }) => {
      if (snapshot) router.refresh();
      else router.replace(`/programs/${encodeURIComponent(planVersionId)}`);
    },
  });
  const { composition, locked, saved, dirty, change, setWorkouts, updateWorkout } = program;

  useEffect(() => {
    // The browser's Back closes the workout, which has its own address.
    const follow = () => {
      pushed.current = false;
      setOpenId(readOpenWorkout(window.location.search));
    };
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, []);

  useEffect(() => {
    const previous = shownId.current;
    if (previous === openId) return;
    shownId.current = openId;
    window.scrollTo?.({ top: 0 });
    // A new workout already has its name focused.
    if (openId && openId === createdId) return;
    const card = previous && document.querySelector<HTMLElement>(`[data-workout="${previous}"] a`);
    if (!openId && card) card.focus();
    else viewRef.current?.focus();
  }, [openId, createdId]);

  const openWorkout = (id: string) => {
    window.history.pushState(null, "", workoutHref(id));
    pushed.current = true;
    setOpenId(id);
  };
  const closeWorkout = () => {
    if (pushed.current) return window.history.back();
    window.history.replaceState(null, "", window.location.pathname);
    setOpenId(null);
  };

  const open = composition.workouts.find((workout) => workout.id === openId) ?? null;
  const moveWorkout = (from: number, to: number) =>
    setWorkouts((workouts) => moveItem(workouts, from, to));
  const workoutName = (name: string | null) => name || t("untitledWorkout");
  const eligible =
    open !== null && snapshot?.active === true && canStart(open, { saved, dirty, locked });
  const programHref = `/programs/${encodeURIComponent(program.planVersionId ?? "")}`;

  if (open) {
    const mainWarmup = composition.workouts.find(
      (item) => item.role === "preparation" && open.preparationIds.includes(item.id),
    );
    const start = eligible ? (
      <TrainingWorkoutStart
        sessionId={open.id}
        action={startAction}
        scheduledStart={scheduledStarts?.[open.id] ?? null}
      />
    ) : (
      <Button type="button" tone="start" disabled>
        <Play aria-hidden />
        {t("startWorkout")}
      </Button>
    );
    // The training page opens a workout of the main program, and gets the person back.
    const fromTraining = origin === "training" && open.id === initialWorkoutId;
    return (
      <WorkoutPlan
        key={open.id}
        ref={viewRef}
        program={program}
        workout={open}
        history={history}
        created={open.id === createdId}
        back={
          fromTraining
            ? { href: TRAINING_PAGE_HREF, label: tPlans("backToTraining"), leavesProgram: true }
            : {
                href: programHref,
                label: t("backToProgram"),
                onBack: closeWorkout,
                leavesProgram: false,
              }
        }
        start={open.role === "main" ? start : null}
        warmup={
          open.role === "main" && mainWarmup
            ? toWorkoutSession(
                { ...mainWarmup, sessionId: mainWarmup.id },
                mainWarmup.exercises,
                program.catalog,
                [],
                history,
              )
            : null
        }
        notice={
          open.role !== "main" ? (
            <p className={programEditorStyles.notice}>{tPlans("warmupStartsWithWorkout")}</p>
          ) : saved && !snapshot?.active ? (
            <p className={programEditorStyles.notice}>{tPlans("startOnlyActivePlan")}</p>
          ) : null
        }
      />
    );
  }

  // One way back per screen: a workout returns to its program, a program to the list.
  const top = (
    <div className={programEditorStyles.top}>
      <BackButton
        href="/programs"
        label={t("backToPrograms")}
        onClick={(event) => {
          if (!program.isDirtyNow()) return;
          event.preventDefault();
          setLeaving(true);
        }}
      />
      <div className={programEditorStyles.tools}>
        <PendingButton
          type="button"
          tone="general"
          pending={program.pending}
          pendingLabel={t("saving")}
          disabled={locked || (saved && !dirty)}
          onClick={() => program.submit()}
        >
          {t("save")}
        </PendingButton>
      </div>
    </div>
  );

  return (
    <section
      key="program"
      ref={viewRef}
      tabIndex={-1}
      aria-labelledby="program-editor-title"
      className={programEditorStyles.view}
    >
      <PageHeader
        back={top}
        marker={
          <Marker>
            <Dumbbell />
          </Marker>
        }
        title={
          <EditorTitle
            value={composition.name}
            untitled={t("untitledProgram")}
            label={t("programName")}
            maxLength={trainingPlanNameMaxLength}
            locked={locked}
            initiallyEditing={!snapshot && !saved}
            onChange={(name) => change((current) => ({ ...current, name }))}
          />
        }
        titleExtras={snapshot?.active ? <Badge variant="success">{tPlans("active")}</Badge> : null}
        description={tPlans("workoutCount", { count: composition.workouts.length })}
      />
      <ProgramEditorNotices program={program} />
      <section className={programEditorStyles.section} aria-labelledby="program-editor-workouts">
        <SectionHeader
          id="program-editor-workouts"
          title={t("workouts")}
          actions={
            <Button
              ref={addRef}
              type="button"
              tone="general"
              disabled={locked}
              onClick={() => {
                const workout = newWorkout(
                  t("newWorkoutName", { number: program.readLatest().workouts.length + 1 }),
                );
                setWorkouts((workouts) => [...workouts, workout]);
                setCreatedId(workout.id);
                openWorkout(workout.id);
              }}
            >
              <Plus aria-hidden />
              {t("addWorkout")}
            </Button>
          }
        />
        {composition.workouts.length === 0 ? (
          <PageState
            titleId="program-editor-no-workouts"
            title={t("noWorkoutsTitle")}
            description={t("noWorkouts")}
          />
        ) : (
          <SortableList onMove={moveWorkout}>
            <ol className={programEditorStyles.workouts} aria-label={t("workouts")}>
              {composition.workouts.map((workout, index) => (
                <SortableRow
                  key={workout.id}
                  id={workout.id}
                  index={index}
                  name={workoutName(workout.name)}
                  disabled={locked}
                  onMove={moveWorkout}
                >
                  {(handle) => (
                    <div data-workout={workout.id}>
                      <LinkCard
                        href={workoutHref(workout.id)}
                        onOpen={(event) => {
                          // A new tab would not have the unsaved workout.
                          event.preventDefault();
                          openWorkout(workout.id);
                        }}
                        handle={locked ? null : handle}
                        marker={
                          <Marker tone={workout.role === "main" ? "accent" : "neutral"}>
                            {workout.role === "main" ? (
                              trainingWorkoutLetter(
                                composition.workouts
                                  .slice(0, index)
                                  .filter((item) => item.role === "main").length,
                              )
                            ) : (
                              <Flame />
                            )}
                          </Marker>
                        }
                        title={workoutName(workout.name)}
                        editTitle={
                          locked
                            ? undefined
                            : {
                                onSave: async (name) => {
                                  if (!name) return t("nameRequired");
                                  updateWorkout(workout.id, { name });
                                  return null;
                                },
                                label: t("workoutName"),
                                editLabel: (name) => t("renameItem", { name: workoutName(name) }),
                                maxLength: trainingPlanNameMaxLength,
                              }
                        }
                        description={t("exerciseCount", { count: workout.exercises.length })}
                        menu={
                          locked ? null : (
                            <MoreActionsMenu
                              label={t("moreActions", { name: workoutName(workout.name) })}
                              items={[
                                {
                                  key: "duplicate",
                                  label: t("duplicateWorkout"),
                                  icon: <Copy aria-hidden />,
                                  onSelect: () =>
                                    setWorkouts((workouts) =>
                                      workouts.toSpliced(
                                        index + 1,
                                        0,
                                        copyWorkout(workout, t("copyName", { name: workout.name })),
                                      ),
                                    ),
                                },
                                {
                                  key: "delete",
                                  label: t("deleteWorkout"),
                                  icon: <Trash2 aria-hidden />,
                                  destructive: true,
                                  onSelect: () => setDeleting(workout),
                                },
                              ]}
                            />
                          )
                        }
                      />
                    </div>
                  )}
                </SortableRow>
              ))}
            </ol>
          </SortableList>
        )}
      </section>
      {leaving ? (
        <UnsavedChangesDialog
          description={t("unsavedProgram")}
          pending={program.pending}
          onSave={() =>
            program.submit((saved) => {
              setLeaving(false);
              if (saved) router.push("/programs");
            })
          }
          onDiscard={() => {
            setLeaving(false);
            program.discardChanges();
            router.push("/programs");
          }}
          onKeepEditing={() => setLeaving(false)}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title={t("deleteWorkoutTitle", { name: workoutName(deleting.name) })}
          description={t("deleteWorkoutDescription")}
          confirmLabel={t("deleteWorkout")}
          cancelLabel={t("cancel")}
          tone="danger"
          restoreFocusRef={addRef}
          onConfirm={() => {
            const removed = deleting.id;
            setWorkouts((workouts) =>
              workouts
                .filter((item) => item.id !== removed)
                .map((item) => ({
                  ...item,
                  preparationIds: item.preparationIds.filter((id) => id !== removed),
                })),
            );
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}
