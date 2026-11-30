"use client";
import { useTranslations } from "next-intl";
import type { ScheduleActivity } from "../../../application/schedule-range";
import { ScheduleConfirm } from "../schedule-confirm/schedule-confirm";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";

/** Deletes an activity after asking what happens to its linked items. */
export function DeleteActivityConfirm({
  activity,
  close,
}: {
  activity: ScheduleActivity;
  close: () => void;
}) {
  const { pending, submit } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  return (
    <ScheduleConfirm
      title={t("deleteTitle", { name: activity.title })}
      description={t("linked", { count: activity.linkedCount })}
      action={t("delete")}
      danger
      policyLabel={t("linkedPolicy")}
      policies={[
        { value: "keep", label: t("keepOnCalendar") },
        { value: "remove", label: t("removeFromCalendar") },
      ]}
      decides={activity.linkedCount > 0}
      busy={pending}
      close={close}
      confirm={(policy) =>
        submit({
          kind: "delete_activity",
          activityId: activity.id,
          expectedRevision: activity.revision,
          policy,
        })
      }
    />
  );
}
