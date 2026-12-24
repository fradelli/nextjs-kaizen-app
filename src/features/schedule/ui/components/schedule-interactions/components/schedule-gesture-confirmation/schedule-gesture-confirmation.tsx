import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { useIntervalText } from "../../../../hooks/use-interval-text";
import type { MoveIntent } from "../../../../schedule-intent";
import { intentCommand, type LinkedPolicy } from "../../../../schedule-intent-command";
import { MoveActivityConfirm } from "../../../move-activity-confirm/move-activity-confirm";
import { useScheduleData } from "../../../schedule-workspace/schedule-workspace.context";

/** Asks what happens to the linked items of a moved activity. */
export function ScheduleGestureConfirmation({
  intent,
  close,
}: {
  intent: MoveIntent;
  close: () => void;
}) {
  const { saveMutation, pending } = useScheduleData();
  const t = useTranslations("schedule");
  const intervalText = useIntervalText();
  const [failed, setFailed] = useState(false);
  const save = async (policy: LinkedPolicy) => {
    const result = await saveMutation(intentCommand(intent, policy));
    if (result) close();
    else setFailed(true);
  };
  return (
    <MoveActivityConfirm
      activity={intent.activity}
      busy={pending}
      close={close}
      confirm={save}
      details={
        <>
          <p>{intervalText(intent)}</p>
          {failed && <ActionMessage tone="error">{t("gestureRetry")}</ActionMessage>}
        </>
      }
    />
  );
}
