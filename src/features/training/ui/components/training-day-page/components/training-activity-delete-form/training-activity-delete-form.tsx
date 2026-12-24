"use client";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { useRouter } from "next/navigation";
import { Button } from "@fradelli/ui/button";
import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { useTrainingActionFeedback } from "@/features/training/ui/hooks/use-training-action-feedback";
import {
  trainingActivityDraftKey,
  isTrainingActivityDraft,
} from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import {
  announceEditorNotice,
  removeActivityEditorDraft,
} from "@/features/training/ui/lib/training-activity-editor-draft/training-activity-editor-draft.utils";
import { TrainingActionFeedback } from "../training-action-feedback/training-action-feedback";
import type { TrainingActivityDeleteFormProps } from "./training-activity-delete-form.types";
export function TrainingActivityDeleteForm({
  civilDate,
  activity,
  action,
  compact = false,
  startedLocally = false,
  onDeleted,
  disabled = false,
  refreshOnSaved = true,
  triggerLabel,
  onBusyChange,
  onConfirmationChange,
}: TrainingActivityDeleteFormProps) {
  const t = useTranslations("training");

  const router = useRouter();
  const [confirming, setConfirming] = useState(false),
    [foundLocalDraft, setFoundLocalDraft] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const submission = useTrainingActionFeedback(
    async (previous, data) => {
      let saved = false;
      try {
        const stored = localStorage.getItem(trainingActivityDraftKey(civilDate, activity.id));
        let active = false;
        if (stored) {
          try {
            active = isTrainingActivityDraft(JSON.parse(stored), activity.id, civilDate);
          } catch {
            /* A corrupt entry does not represent an active execution. */
          }
        }
        if (startedLocally || active) {
          return { status: "invalid" as const, message: t("activeWorkoutBeforeChanges") };
        }
        const result = await action(previous, data);
        saved = result.status === "saved";
        if (saved) {
          let cleared = true;
          try {
            window.localStorage.removeItem(trainingActivityDraftKey(civilDate, activity.id));
          } catch {
            cleared = false;
          }
          if (!removeActivityEditorDraft(activity.id)) cleared = false;
          if (!cleared) announceEditorNotice(t("deletedCleanupFailed"));
          busy.current = false;
          onBusyChange?.(false);
          onConfirmationChange?.(false);
          setConfirming(false);
          onDeleted?.();
          if (refreshOnSaved) router.refresh();
        }
        return result;
      } catch {
        return {
          status: "invalid" as const,
          message: t("deleteUnconfirmed"),
        };
      } finally {
        if (!saved) {
          busy.current = false;
          onBusyChange?.(false);
        }
      }
    },
    { refreshOnSaved: false },
  );
  function setConfirmation(next: boolean) {
    setConfirming(next);
    onConfirmationChange?.(next);
  }
  if (activity.status === "completed") return null;
  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size={compact && !triggerLabel ? "icon" : "default"}
        tone="danger"
        disabled={
          disabled ||
          submission.pending ||
          startedLocally ||
          activity.status === "in_progress" ||
          activity.status === "paused"
        }
        aria-label={triggerLabel ?? t("deleteActivity")}
        onClick={() => {
          try {
            setFoundLocalDraft(
              Boolean(localStorage.getItem(trainingActivityDraftKey(civilDate, activity.id))),
            );
          } catch {
            setFoundLocalDraft(false);
          }
          setConfirmation(true);
        }}
      >
        {triggerLabel ? (
          triggerLabel
        ) : compact ? (
          <Trash2 size={20} aria-hidden="true" focusable="false" />
        ) : (
          t("deleteActivity")
        )}
      </Button>
      {confirming ? (
        <ConfirmDialog
          title={t("deleteActivityQuestion")}
          description={
            <>
              <p>
                <strong>{activity.name}</strong> · {civilDate}
              </p>
              <p>
                {activity.status === "scheduled" && !startedLocally && !foundLocalDraft
                  ? t("removeFromSchedule")
                  : t("deleteStartedActivity")}
              </p>
            </>
          }
          confirmLabel={t("deleteActivity")}
          pendingLabel={t("deleting")}
          cancelLabel={t("keepActivity")}
          tone="danger"
          pending={submission.pending}
          restoreFocusRef={triggerRef}
          onClose={() => {
            if (!busy.current) setConfirmation(false);
          }}
          form={{
            action: submission.formAction,
            onSubmit: (event) => {
              if (busy.current || disabled) {
                event.preventDefault();
                return;
              }
              busy.current = true;
              onBusyChange?.(true);
            },
          }}
        >
          <input type="hidden" name="civilDate" value={civilDate} />
          <input type="hidden" name="activityId" value={activity.id} />
          <input type="hidden" name="expectedRevision" value={activity.revision} />
          {submission.pending ? null : (
            <TrainingActionFeedback state={submission.state} pending={false} />
          )}
        </ConfirmDialog>
      ) : null}
    </>
  );
}
