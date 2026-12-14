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
import { ArrowLeft, CircleCheck, Dumbbell, Ellipsis, History, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { TrainingPlanActivateDialog } from "@/features/training/ui/components/training-plan-activate-dialog/training-plan-activate-dialog";
import { TrainingPlanRenameDialog } from "@/features/training/ui/components/training-plan-rename-dialog/training-plan-rename-dialog";
import { trainingPlanHeaderStyles } from "./training-plan-header.styles";
import type { TrainingPlanHeaderProps } from "./training-plan-header.types";

export function TrainingPlanHeader({ plan, workoutCount, actions }: TrainingPlanHeaderProps) {
  const t = useTranslations("plans");
  const router = useRouter();
  const [dialog, setDialog] = useState<"rename" | "activate" | null>(null);
  const renameRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const name = plan.name ?? t("unnamedPlan");
  // Another version of this same plan is the active one: say so instead of mixing them up.
  const activeSibling = plan.active
    ? null
    : (plan.versions.find((version) => version.active) ?? null);

  return (
    <header className={trainingPlanHeaderStyles.root}>
      <Link href="/plans" className={trainingPlanHeaderStyles.back}>
        <ArrowLeft size={14} aria-hidden />
        {t("backToPlans")}
      </Link>
      <div className={trainingPlanHeaderStyles.body}>
        <div className={trainingPlanHeaderStyles.icon}>
          <Dumbbell aria-hidden />
        </div>
        <div className={trainingPlanHeaderStyles.content}>
          <div className={trainingPlanHeaderStyles.heading}>
            <h1 id="training-plan-title" className={trainingPlanHeaderStyles.title}>
              {name}
            </h1>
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
          <Button
            ref={renameRef}
            variant="outline"
            size="icon"
            aria-label={t("renameTitle")}
            onClick={() => setDialog("rename")}
          >
            <Pencil aria-hidden />
          </Button>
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
                  <DropdownMenuItem onClick={() => setDialog("activate")}>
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
      {dialog === "rename" ? (
        <TrainingPlanRenameDialog
          plan={plan}
          action={actions.rename}
          restoreFocusRef={renameRef}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog === "activate" ? (
        <TrainingPlanActivateDialog
          plan={plan}
          replacing={plan.activePlan}
          action={actions.activate}
          restoreFocusRef={menuRef}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </header>
  );
}
