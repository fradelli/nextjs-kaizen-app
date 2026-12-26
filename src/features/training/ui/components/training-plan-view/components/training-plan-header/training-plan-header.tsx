"use client";

import { Badge } from "@fradelli/ui/badge";
import { CircleCheck, Dumbbell, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { EditableText } from "@/components/shared/editable-text/editable-text";
import { Marker } from "@/components/shared/marker/marker";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { PageHeader, PageTitle } from "@/components/shared/page-header/page-header";
import { pageHeaderStyles } from "@/components/shared/page-header/page-header.styles";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { PlanActivateDialog } from "@/components/shared/plan-activate-dialog/plan-activate-dialog";
import { PlanDeleteDialog } from "@/components/shared/plan-delete-dialog/plan-delete-dialog";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { useTrainingPlanCommand } from "@/features/training/ui/hooks/use-training-plan-command/use-training-plan-command";
import { useTrainingPlanActivation } from "@/features/training/ui/hooks/use-training-plan-activation/use-training-plan-activation";
import type { TrainingPlanHeaderProps } from "./training-plan-header.types";

/**
 * The plan name, active badge, and workout count. A plan reads as one plan: its versions stay in
 * the database for the workouts recorded with them, and never show here.
 */
export function TrainingPlanHeader({ plan, workoutCount, actions }: TrainingPlanHeaderProps) {
  const t = useTranslations("plans");
  const tDeletion = useTranslations("planDeletion");
  const router = useRouter();
  const [dialog, setDialog] = useState<"activate" | "delete" | null>(null);
  const remove = useTrainingPlanCommand(actions.remove);
  const saveName = useTrainingNameSave(actions.rename, { planVersionId: plan.id });
  const activate = useTrainingPlanActivation(actions.activate);
  const menuRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <PageHeader
        back={<BackButton href="/programs" label={t("backToPlans")} />}
        marker={
          <Marker>
            <Dumbbell />
          </Marker>
        }
        title={
          <EditableText
            value={plan.name}
            onSave={saveName}
            label={t("nameLabel")}
            editLabel={(value) => t("renamePlan", { name: value ?? t("unnamedPlan") })}
            placeholder={t("unnamedPlan")}
            maxLength={trainingPlanNameMaxLength}
            textClassName={pageHeaderStyles.title}
          >
            {(text) => <PageTitle id="training-plan-title">{text ?? t("unnamedPlan")}</PageTitle>}
          </EditableText>
        }
        titleExtras={plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
        description={t("workoutCount", { count: workoutCount })}
        actions={
          <MoreActionsMenu
            label={t("planMenu")}
            triggerRef={menuRef}
            items={[
              ...(plan.active
                ? []
                : [
                    {
                      key: "activate",
                      label: t("makeActive"),
                      icon: <CircleCheck aria-hidden />,
                      onSelect: () => setDialog("activate"),
                    },
                  ]),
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
      {dialog === "activate" ? (
        <PlanActivateDialog
          plan={plan}
          replacing={plan.activePlan}
          note={t("activateHistory")}
          activate={() => activate(plan.id)}
          restoreFocusRef={menuRef}
          onClose={() => setDialog(null)}
        />
      ) : dialog === "delete" && plan.active ? (
        // The active plan stays: the person makes another plan active first.
        <ConfirmDialog
          title={tDeletion("activeTitle")}
          description={tDeletion("activeDescription")}
          cancelLabel={t("close")}
          restoreFocusRef={menuRef}
          onClose={() => setDialog(null)}
        />
      ) : dialog === "delete" ? (
        <PlanDeleteDialog
          name={plan.name}
          note={t("deleteHistory")}
          remove={() => remove({ planVersionId: plan.id })}
          restoreFocusRef={menuRef}
          // The plan is gone: the list of plans opens.
          onDeleted={() => router.push("/programs")}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
