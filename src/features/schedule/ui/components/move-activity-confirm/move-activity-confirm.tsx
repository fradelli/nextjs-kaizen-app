"use client";
import { useTranslations } from "next-intl";
import type { ScheduleActivity } from "../../../application/schedule-range";
import type { LinkedPolicy } from "../../schedule-intent-command";
import { ScheduleConfirm, type ScheduleConfirmProps } from "../schedule-confirm/schedule-confirm";

/** Asks what happens to the linked items of a moved activity. */
export function MoveActivityConfirm({
  activity,
  ...dialog
}: Pick<ScheduleConfirmProps<LinkedPolicy>, "busy" | "close" | "confirm" | "details"> & {
  activity: ScheduleActivity;
}) {
  const t = useTranslations("schedule");
  return (
    <ScheduleConfirm
      {...dialog}
      title={t("moveTitle", { name: activity.title })}
      description={t("linked", { count: activity.linkedCount })}
      action={t("move")}
      policyLabel={t("linkedPolicy")}
      policies={[
        { value: "keep", label: t("keepTimes") },
        { value: "shift", label: t("shiftTimes") },
      ]}
    />
  );
}
