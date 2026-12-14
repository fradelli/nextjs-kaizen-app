"use client";

import { Button } from "@fradelli/ui/button";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { TrainingPlanRenameDialog } from "@/features/training/ui/components/training-plan-rename-dialog/training-plan-rename-dialog";
import type { TrainingPlanRenameButtonProps } from "./training-plan-rename-button.types";

/** The pencil beside a plan name; it opens the rename dialog. */
export function TrainingPlanRenameButton({ plan, action }: TrainingPlanRenameButtonProps) {
  const t = useTranslations("plans");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const name = plan.name ?? t("unnamedPlan");

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("renamePlan", { name })}
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden />
      </Button>
      {open ? (
        <TrainingPlanRenameDialog
          plan={plan}
          action={action}
          restoreFocusRef={trigger}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
