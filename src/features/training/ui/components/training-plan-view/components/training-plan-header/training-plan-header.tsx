"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import { CircleCheck, Dumbbell, Ellipsis, History } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import { TrainingPlanActivateDialog } from "@/features/training/ui/components/training-plan-activate-dialog/training-plan-activate-dialog";
import { TrainingPlanRenameButton } from "@/features/training/ui/components/training-plan-rename-button/training-plan-rename-button";
import { trainingPlanHeaderStyles } from "./training-plan-header.styles";
import type { TrainingPlanHeaderProps } from "./training-plan-header.types";

export function TrainingPlanHeader({ plan, workoutCount, actions }: TrainingPlanHeaderProps) {
  const t = useTranslations("plans");
  const router = useRouter();
  const [activating, setActivating] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const name = plan.name ?? t("unnamedPlan");
  // Another version of this same plan is the active one: say so instead of mixing them up.
  const activeSibling = plan.active
    ? null
    : (plan.versions.find((version) => version.active) ?? null);

  return (
    <header className={trainingPlanHeaderStyles.root}>
      <BackButton href="/plans" label={t("backToPlans")} />
      <div className={trainingPlanHeaderStyles.body}>
        <div className={trainingPlanHeaderStyles.icon}>
          <Dumbbell aria-hidden />
        </div>
        <div className={trainingPlanHeaderStyles.content}>
          <div className={trainingPlanHeaderStyles.heading}>
            <h1 id="training-plan-title" className={trainingPlanHeaderStyles.title}>
              {name}
            </h1>
            <TrainingPlanRenameButton plan={plan} action={actions.rename} />
            {plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
          </div>
          <p className={trainingPlanHeaderStyles.metadata}>
            <span>{t("versionLink", { version: plan.version })}</span>
            <span aria-hidden>·</span>
            <span>{t("workoutCount", { count: workoutCount })}</span>
            {activeSibling ? (
              <>
                <span aria-hidden>·</span>
                <Link
                  href={`/plans/${encodeURIComponent(activeSibling.id)}`}
                  className={trainingPlanHeaderStyles.activeVersionLink}
                >
                  {t("viewActiveVersion", { version: activeSibling.version })}
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <div className={trainingPlanHeaderStyles.actions}>
          <DropdownMenu>
            <DropdownMenuTrigger
              ref={menuRef}
              render={<Button variant="outline" size="icon" aria-label={t("planMenu")} />}
            >
              <Ellipsis aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              {plan.active ? null : (
                <>
                  <DropdownMenuItem onClick={() => setActivating(true)}>
                    <CircleCheck aria-hidden />
                    {t("makeActive")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <History aria-hidden />
                  {t("versions")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={plan.id}
                    onValueChange={(id) => router.push(`/plans/${encodeURIComponent(String(id))}`)}
                  >
                    {plan.versions.map((version) => (
                      <DropdownMenuRadioItem key={version.id} value={version.id}>
                        {t("versionLink", { version: version.version })}
                        {version.active ? (
                          <DropdownMenuShortcut>{t("active")}</DropdownMenuShortcut>
                        ) : null}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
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
