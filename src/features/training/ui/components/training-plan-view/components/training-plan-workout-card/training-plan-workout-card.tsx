"use client";

import { Link2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { PlanDeleteDialog } from "@/components/shared/plan-delete-dialog/plan-delete-dialog";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { TrainingWorkoutCard } from "@/features/training/ui/components/training-workout-card/training-workout-card";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { useTrainingPlanCommand } from "@/features/training/ui/hooks/use-training-plan-command/use-training-plan-command";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingPlanWorkoutHref } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { TrainingWarmupLinkDialog } from "./components/training-warmup-link-dialog/training-warmup-link-dialog";
import type { TrainingPlanWorkoutCardProps } from "./training-plan-workout-card.types";

type Dialog = "delete" | "link" | null;

/**
 * The workout card of the plan page: the pencil beside the name edits it in place, and the "⋯"
 * menu deletes it or, for a warm-up, links it to a workout.
 */
export function TrainingPlanWorkoutCard({
  planVersionId,
  planActive,
  session,
  marker,
  mainWorkouts,
  actions,
}: TrainingPlanWorkoutCardProps) {
  const t = useTranslations("plans");
  const menuRef = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const saveName = useTrainingNameSave(actions.renameWorkout, {
    planVersionId,
    sessionId: session.sessionId,
  });
  const removeWorkout = useTrainingPlanCommand(actions.removeWorkout);
  const linkWarmup = useTrainingPlanCommand(actions.linkWarmup);
  const warmup = marker === null;
  const name = formatTrainingDisplayText(session.name);
  const close = () => setDialog(null);

  return (
    <>
      <TrainingWorkoutCard
        href={trainingPlanWorkoutHref(planVersionId, session.sessionId, "plan")}
        session={session}
        marker={marker}
        editTitle={{
          onSave: saveName,
          label: t("workoutNameLabel"),
          editLabel: (value) => t("renamePlan", { name: value ?? "" }),
          maxLength: trainingPlanNameMaxLength,
        }}
        menu={
          <MoreActionsMenu
            label={t("moreActions", { name })}
            triggerRef={menuRef}
            items={[
              ...(warmup
                ? [
                    {
                      key: "link",
                      label: t("linkWarmup"),
                      icon: <Link2 aria-hidden />,
                      onSelect: () => setDialog("link"),
                    },
                  ]
                : []),
              {
                key: "delete",
                label: t("delete"),
                icon: <Trash2 aria-hidden />,
                destructive: true,
                onSelect: () => setDialog("delete"),
              },
            ]}
          />
        }
      />
      {dialog && planActive ? (
        // Changing the active plan is refused, as in the editor: another plan becomes active first.
        <ConfirmDialog
          title={t("activePlanTitle")}
          description={t("activePlanLocked")}
          cancelLabel={t("close")}
          restoreFocusRef={menuRef}
          onClose={close}
        />
      ) : dialog === "delete" ? (
        <PlanDeleteDialog
          name={name}
          note={t("deleteWorkoutHistory")}
          remove={() => removeWorkout({ planVersionId, sessionId: session.sessionId })}
          restoreFocusRef={menuRef}
          onDeleted={close}
          onClose={close}
        />
      ) : dialog === "link" ? (
        <TrainingWarmupLinkDialog
          warmupName={session.name}
          workouts={mainWorkouts.filter(
            (workout) => workout.compatiblePreparationSessionIds[0] !== session.sessionId,
          )}
          link={(workoutId) =>
            linkWarmup({ planVersionId, sessionId: session.sessionId, workoutId })
          }
          restoreFocusRef={menuRef}
          onClose={close}
        />
      ) : null}
    </>
  );
}
