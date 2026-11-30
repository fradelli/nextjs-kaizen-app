import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@fradelli/ui/toast";
import { localParts } from "../../../schedule-format";
import {
  needsLinkedDecision,
  type MoveIntent,
  type ScheduleIntent,
} from "../../../schedule-intent";
import { intentCommand } from "../../../schedule-intent-command";
import { intervalInstants } from "../../../schedule-minutes";
import type { SchedulePreviewStore } from "../../../schedule-preview-store";
import {
  useScheduleData,
  useScheduleEditorAction,
} from "../../schedule-workspace/schedule-workspace.context";

/** What happens with the intent of a finished gesture. */
export function useGestureProposal(preview: SchedulePreviewStore) {
  const { saveMutation, pending } = useScheduleData();
  const setEditor = useScheduleEditorAction();
  const t = useTranslations("schedule");
  const [decision, setDecision] = useState<MoveIntent | null>(null);

  function propose(intent: ScheduleIntent) {
    if (intent.kind !== "group" && intent.error) {
      toast.add({ title: t(`errors.${intent.error}`), type: "error" });
      return;
    }
    if (intent.kind === "create") {
      const { startsAt, endsAt } = intervalInstants(intent);
      const start = localParts(startsAt);
      const end = localParts(endsAt);
      setEditor({
        kind: "activity",
        date: start.date,
        start: start.time,
        end: end.time,
        endDate: end.date,
      });
      return;
    }
    // The preview stays on the destination until the server answers; failures report a toast.
    preview.set(intent);
    if (needsLinkedDecision(intent)) {
      setDecision(intent);
      return;
    }
    void saveMutation(intentCommand(intent)).finally(() => {
      if (preview.get() === intent) preview.set(null);
      if ("activity" in intent) restoreFocus(intent.activity.id);
    });
  }

  function closeDecision() {
    if (pending || !decision) return;
    setDecision(null);
    preview.set(null);
    restoreFocus(decision.activity.id);
  }

  return { propose, decision, closeDecision };
}

/** Entering or leaving a block redraws the card; keyboard users keep their place. */
function restoreFocus(activityId: string) {
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    document
      .querySelector<HTMLElement>(`[data-schedule-activity="${activityId}"] button`)
      ?.focus({ preventScroll: true });
  });
}
