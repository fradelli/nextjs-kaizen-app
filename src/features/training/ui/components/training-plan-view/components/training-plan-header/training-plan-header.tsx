"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import { CircleCheck, Dumbbell, Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { TrainingPlanActivateDialog } from "@/features/training/ui/components/training-plan-activate-dialog/training-plan-activate-dialog";
import { EditableText } from "@/components/shared/editable-text/editable-text";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { trainingPlanHeaderStyles } from "./training-plan-header.styles";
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
    <header className={trainingPlanHeaderStyles.root}>
      <BackButton href="/plans" label={t("backToPlans")} />
      <div className={trainingPlanHeaderStyles.body}>
        <div className={trainingPlanHeaderStyles.icon}>
          <Dumbbell aria-hidden />
        </div>
        <div className={trainingPlanHeaderStyles.content}>
          <div className={trainingPlanHeaderStyles.heading}>
            <EditableText
              value={plan.name}
              onSave={saveName}
              label={t("nameLabel")}
              editLabel={(value) => t("renamePlan", { name: value ?? t("unnamedPlan") })}
              placeholder={t("unnamedPlan")}
              maxLength={trainingPlanNameMaxLength}
              textClassName={trainingPlanHeaderStyles.title}
            >
              {(text) => (
                <h1 id="training-plan-title" className={trainingPlanHeaderStyles.title}>
                  {text ?? t("unnamedPlan")}
                </h1>
              )}
            </EditableText>
            {plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
          </div>
          <p className={trainingPlanHeaderStyles.metadata}>
            {t("workoutCount", { count: workoutCount })}
          </p>
        </div>
        {plan.active ? null : (
          <div className={trainingPlanHeaderStyles.actions}>
            <DropdownMenu>
              <DropdownMenuTrigger
                ref={menuRef}
                render={<Button variant="outline" size="icon" aria-label={t("planMenu")} />}
              >
                <Ellipsis aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuItem onClick={() => setActivating(true)}>
                  <CircleCheck aria-hidden />
                  {t("makeActive")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
      {activating ? (
        <TrainingPlanActivateDialog
          plan={plan}
          replacing={plan.activePlan}
          action={actions.activate}
          restoreFocusRef={menuRef}
          onClose={() => setActivating(false)}
        />
      ) : null}
    </header>
  );
}
