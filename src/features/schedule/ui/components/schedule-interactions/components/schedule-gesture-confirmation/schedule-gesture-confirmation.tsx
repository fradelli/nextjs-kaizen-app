import { useState } from "react";
import { useTranslations } from "next-intl";
import { useScheduleData } from "../../../schedule-workspace/schedule-workspace";
import { ScheduleConfirm } from "../../../schedule-confirm/schedule-confirm";
import { intentCommand, minuteInstant } from "../../schedule-interactions.utils";
import { localParts } from "../../../../schedule-format";
import type { ScheduleIntent } from "../../schedule-interactions.types";

/** Asks what happens to the linked items of a moved activity. */
export function ScheduleGestureConfirmation({
  intent,
  close,
}: {
  intent: ScheduleIntent;
  close: () => void;
}) {
  const s = useScheduleData();
  const t = useTranslations("schedule");
  const [failed, setFailed] = useState(false);
  const start = localParts(minuteInstant(intent.start)),
    end = localParts(minuteInstant(intent.end));
  const interval = t("dragInterval", {
    start: `${start.date} ${start.time}`,
    end: `${end.date} ${end.time}`,
  });
  const save = async (policy: "keep" | "shift") => {
    const result = await s.saveMutation(intentCommand(intent, policy));
    if (result) close();
    else setFailed(true);
  };
  return (
    <ScheduleConfirm
      kind="move"
      title={intent.activity?.title ?? ""}
      count={intent.activity?.linkedCount ?? 0}
      busy={s.pending}
      close={close}
      confirm={(policy) => {
        if (policy !== "remove") void save(policy);
      }}
      details={
        <>
          <p>{interval}</p>
          {failed && <p role="alert">{t("gestureRetry")}</p>}
        </>
      }
    />
  );
}
