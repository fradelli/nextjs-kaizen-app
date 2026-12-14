"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@fradelli/ui/item";
import { CircleCheck, Dumbbell, EllipsisVertical, Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { TrainingPlanActivateDialog } from "@/features/training/ui/components/training-plan-activate-dialog/training-plan-activate-dialog";
import { TrainingPlanRenameDialog } from "@/features/training/ui/components/training-plan-rename-dialog/training-plan-rename-dialog";
import { trainingPlanCardStyles } from "./training-plan-card.styles";
import type { TrainingPlanCardProps } from "./training-plan-card.types";

export function TrainingPlanCard({ plan, activePlan, actions }: TrainingPlanCardProps) {
  const t = useTranslations("plans");
  const [dialog, setDialog] = useState<"rename" | "activate" | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const displayName = plan.name ?? t("unnamedPlan");

  return (
    <Item variant="outline" size="sm" className={trainingPlanCardStyles.root}>
      <ItemMedia variant="icon">
        <Dumbbell aria-hidden />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className={trainingPlanCardStyles.title}>
          <Link
            href={`/plans/${encodeURIComponent(plan.id)}`}
            className={
              plan.name
                ? trainingPlanCardStyles.link
                : `${trainingPlanCardStyles.link} ${trainingPlanCardStyles.unnamed}`
            }
          >
            {displayName}
          </Link>
          {plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
        </ItemTitle>
        <ItemDescription>{t("workoutCount", { count: plan.workoutCount })}</ItemDescription>
      </ItemContent>
      <ItemActions className={trainingPlanCardStyles.actions}>
        <DropdownMenu>
          <DropdownMenuTrigger
            ref={menuTriggerRef}
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("planActions", { name: displayName })}
              />
            }
          >
            <EllipsisVertical aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-40">
            <DropdownMenuItem onClick={() => setDialog("rename")}>
              <Pencil aria-hidden />
              {t("rename")}
            </DropdownMenuItem>
            {plan.active ? null : (
              <DropdownMenuItem onClick={() => setDialog("activate")}>
                <CircleCheck aria-hidden />
                {t("makeActive")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </ItemActions>
      {dialog === "rename" ? (
        <TrainingPlanRenameDialog
          plan={plan}
          action={actions.rename}
          restoreFocusRef={menuTriggerRef}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog === "activate" ? (
        <TrainingPlanActivateDialog
          plan={plan}
          replacing={activePlan}
          action={actions.activate}
          restoreFocusRef={menuTriggerRef}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </Item>
  );
}
