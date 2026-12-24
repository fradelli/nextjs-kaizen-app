"use client";

import { Badge } from "@fradelli/ui/badge";
import { CircleCheck, Dumbbell, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { EditableText } from "@/components/shared/editable-text/editable-text";
import { Marker } from "@/components/shared/marker/marker";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { PageHeader, PageTitle } from "@/components/shared/page-header/page-header";
import { pageHeaderStyles } from "@/components/shared/page-header/page-header.styles";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { PlanActivateDialog } from "@/components/shared/plan-activate-dialog/plan-activate-dialog";
import { trainingPlanFailureMessageKey } from "@/features/training/ui/lib/training-plan-feedback";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import type { TrainingPlanHeaderProps } from "./training-plan-header.types";

/**
 * The plan name, active badge, and workout count. A plan reads as one plan: its versions stay in
 * the database for the workouts recorded with them, and never show here.
 */
export function TrainingPlanHeader({ plan, workoutCount, actions }: TrainingPlanHeaderProps) {
  const t = useTranslations("plans");
  const [activating, setActivating] = useState(false);
  const saveName = useTrainingNameSave(actions.rename, { planVersionId: plan.id });
  const menuRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <PageHeader
        back={<BackButton href="/plans" label={t("backToPlans")} />}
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
                      onSelect: () => setActivating(true),
                    },
                  ]),
              // Deleting plans arrives with the plan editor of KZ-E06-T29.
              {
                key: "delete",
                label: t("delete"),
                icon: <Trash2 aria-hidden />,
                destructive: true,
                unavailableHint: t("comingSoon"),
              },
            ]}
          />
        }
      />
      {activating ? (
        <PlanActivateDialog
          plan={plan}
          replacing={plan.activePlan}
          note={t("activateHistory")}
          activate={async () => {
            const data = new FormData();
            data.set("planVersionId", plan.id);
            const failure = trainingPlanFailureMessageKey(await actions.activate(data));
            return failure ? t(failure) : null;
          }}
          restoreFocusRef={menuRef}
          onClose={() => setActivating(false)}
        />
      ) : null}
    </>
  );
}
