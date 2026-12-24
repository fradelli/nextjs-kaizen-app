"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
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
    <ConfirmDialog
      title={title}
      description={description}
      confirmLabel={action}
      cancelLabel={t("cancel")}
      tone={danger ? "danger" : "general"}
      pending={busy}
      onConfirm={() => confirm(policy)}
      onClose={close}
    >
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
    </ConfirmDialog>
  );
}
