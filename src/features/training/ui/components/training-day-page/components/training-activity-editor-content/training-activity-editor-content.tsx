"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@fradelli/ui/button";
import { PendingButton } from "@fradelli/ui/pending-button";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { useCallback, useId, useRef, useState } from "react";
import {
  activityEditorContext,
  initialActivityEditorValues,
  sameActivityEditorValues,
} from "@/features/training/ui/lib/training-activity-editor-draft/training-activity-editor-draft.utils";
import { TrainingActivityModal } from "../training-activity-modal/training-activity-modal";
import { TrainingActivityForm } from "../training-activity-form/training-activity-form";
import { TrainingActivityDeleteForm } from "../training-activity-delete-form/training-activity-delete-form";
import { TrainingActivityCompletionDialog } from "../training-activity-completion-dialog/training-activity-completion-dialog";
import { supportsRetrospectiveTrainingRecord } from "@/features/training/domain/training-retrospective-record.rules";
import type { TrainingActivityEditorContentProps } from "./training-activity-editor-content.types";

export function TrainingActivityEditorContent({
  selectedPeriod,
  civilDate,
  activity,
  availablePlan,
  actions,
  startedLocally,
  onClose,
  onCommitted,
  onReload,
  triggerRef,
}: TrainingActivityEditorContentProps) {
  const t = useTranslations("training");
  const feedback = useTranslations("feedback");

  const formId = useId();
  const currentContext = activityEditorContext(civilDate, activity, availablePlan);
  const [base] = useState(() => ({
    context: currentContext,
    baseValues: initialActivityEditorValues(civilDate, activity, availablePlan),
  }));
  const [initialValues] = useState(() =>
    selectedPeriod
      ? {
          ...base.baseValues,
          plannedStartTime: selectedPeriod.start,
          manualEndTime: selectedPeriod.end,
          automaticEnd: false,
        }
      : base.baseValues,
  );
  const [dirty, setDirty] = useState(Boolean(selectedPeriod));
  const trackChanges = useCallback(
    (values: typeof initialValues) => {
      setDirty(!sameActivityEditorValues(base.baseValues, values));
    },
    [base],
  );
  const [failedTarget, setFailedTarget] = useState<string | null>(null);
  const [busyKind, setBusyKind] = useState<"save" | "delete" | null>(null),
    [confirmingDelete, setConfirmingDelete] = useState(false);
  const busy = useRef(false),
    confirmation = useRef(false);
  const changed = JSON.stringify(base.context) !== JSON.stringify(currentContext);
  const blocked = changed || failedTarget !== null;
  const saveBusy = useCallback((next: boolean) => {
    busy.current = next;
    setBusyKind(next ? "save" : null);
  }, []);
  const deleteBusy = useCallback((next: boolean) => {
    busy.current = next;
    setBusyKind(next ? "delete" : null);
  }, []);
  const deleteConfirmation = useCallback((next: boolean) => {
    confirmation.current = next;
    setConfirmingDelete(next);
  }, []);
  const [correcting, setCorrecting] = useState(false);
  const correctionTrigger = useRef<HTMLButtonElement>(null);
  const correctable =
    activity?.status === "completed" &&
    supportsRetrospectiveTrainingRecord(activity.type, activity.hasSession) &&
    !activity.startedAt;
  function reload() {
    if (onReload) onReload();
    else onCommitted(failedTarget ?? civilDate);
  }
  function requestClose() {
    if (busy.current || confirmation.current) return;
    // The schedule behind the form is out of date, so closing it also refreshes.
    if (blocked) reload();
    else onClose();
  }
  const lock = busyKind !== null || confirmingDelete;
  return (
    <TrainingActivityModal
      placement="right"
      title={activity ? t("editActivity") : t("addActivity")}
      busy={lock}
      restoreFocusRef={triggerRef}
      onRequestClose={requestClose}
      footer={
        <>
          {activity ? (
            <TrainingActivityDeleteForm
              civilDate={civilDate}
              activity={activity}
              action={actions.deleteActivity}
              refreshOnSaved={false}
              startedLocally={startedLocally}
              disabled={busyKind !== null || blocked}
              onBusyChange={deleteBusy}
              onConfirmationChange={deleteConfirmation}
              onDeleted={() => onCommitted(civilDate)}
            />
          ) : dirty ? (
            <Button
              type="button"
              variant="ghost"
              tone="danger"
              disabled={lock}
              onClick={requestClose}
            >
              {t("deleteDraft")}
            </Button>
          ) : (
            <span />
          )}
          <PendingButton
            type="submit"
            form={formId}
            tone={activity ? undefined : "general"}
            pending={busyKind === "save"}
            pendingLabel={t("saving")}
            disabled={lock || blocked}
          >
            {activity ? t("saveChanges") : t("addActivity")}
          </PendingButton>
        </>
      }
    >
      <TrainingActivityForm
        onPanelClose={requestClose}
        civilDate={civilDate}
        activity={activity}
        availablePlan={availablePlan}
        action={activity ? actions.updateActivity : actions.addActivity}
        editor={{
          formId,
          initialValues,
          blocked: blocked,
          readOnly: blocked,
          onValuesChange: trackChanges,
          onBusyChange: saveBusy,
          onSaved: ({ targetCivilDate }) => onCommitted(targetCivilDate),
          onNeedsReload: ({ targetCivilDate }) => setFailedTarget(targetCivilDate),
        }}
      />
      {blocked && busyKind === null ? (
        <div className="grid justify-items-start gap-2 pb-2">
          {failedTarget === null ? (
            <ActionMessage tone="error">{feedback("recordChanged")}</ActionMessage>
          ) : null}
          <Button type="button" variant="outline" disabled={lock} onClick={reload}>
            {t("reload")}
          </Button>
        </div>
      ) : null}
      {correctable ? (
        <Button
          ref={correctionTrigger}
          type="button"
          variant="outline"
          disabled={lock || blocked}
          onClick={() => setCorrecting(true)}
        >
          {t("correctFeedback")}
        </Button>
      ) : null}
      {correcting && activity ? (
        <TrainingActivityCompletionDialog
          civilDate={civilDate}
          activity={activity}
          action={actions.controlActivity}
          mode="update_feedback"
          snapshot={null}
          completionRequestedAt={null}
          executionChanged={false}
          triggerRef={correctionTrigger}
          onClose={() => setCorrecting(false)}
          onSaved={() => {
            setCorrecting(false);
            onCommitted(civilDate);
          }}
        />
      ) : null}
      {activity?.structured ? (
        <Button variant="outline" asChild>
          <Link href={`/workout/activity/${encodeURIComponent(activity.id)}?date=${civilDate}`}>
            {t("backToWorkout")}
          </Link>
        </Button>
      ) : null}
    </TrainingActivityModal>
  );
}
