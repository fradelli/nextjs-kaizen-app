"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@fradelli/ui/dialog";
import { ScheduleSelect, type SelectOption } from "../schedule-select/schedule-select";

export type ScheduleConfirmProps<Policy extends string> = {
  title: string;
  description: string;
  action: string;
  danger?: boolean;
  policyLabel: string;
  /** The first one is the default, and the answer when there is nothing to decide. */
  policies: readonly [SelectOption<Policy>, ...SelectOption<Policy>[]];
  decides?: boolean;
  busy: boolean;
  close: () => void;
  confirm: (policy: Policy) => void;
  details?: ReactNode;
};

/** Asks for a confirmation, and what happens to the items that depend on the changed one. */
export function ScheduleConfirm<Policy extends string>({
  title,
  description,
  action,
  danger = false,
  policyLabel,
  policies,
  decides = true,
  busy,
  close,
  confirm,
  details,
}: ScheduleConfirmProps<Policy>) {
  const t = useTranslations("schedule");
  const [policy, setPolicy] = useState(policies[0].value);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:translate-x-0 max-md:translate-y-0 max-md:max-w-none max-md:rounded-b-none"
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {details}
        {decides && (
          <ScheduleSelect
            label={policyLabel}
            value={policy}
            onChange={setPolicy}
            disabled={busy}
            items={policies}
          />
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={close}>
            {t("cancel")}
          </Button>
          <Button
            tone={danger ? "danger" : "general"}
            disabled={busy}
            onClick={() => confirm(policy)}
          >
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
