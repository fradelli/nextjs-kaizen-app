"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Item, ItemContent, ItemTitle } from "@fradelli/ui/item";
import { Button } from "@fradelli/ui/button";
import { supportsRetrospectiveTrainingRecord } from "../../../domain/training-retrospective-record.rules";
import { useTrainingDayActivity } from "../../hooks/use-training-day-activity";
import { TrainingActivityEditorContent } from "../training-day-page/components/training-activity-editor-content/training-activity-editor-content";
import { TrainingActivityCompletionDialog } from "../training-day-page/components/training-activity-completion-dialog/training-activity-completion-dialog";
import { TrainingCompletionCheckbox } from "../training-completion-checkbox/training-completion-checkbox";
import type { TrainingCalendarEventProps } from "./training-calendar-event.types";
import styles from "./training-calendar-event.module.css";

/** Card of a workout in the grid. It opens the editor, and its checkbox records an external activity. */
export function TrainingCalendarEvent({
  activity,
  civilDate,
  actions,
  compact = false,
  loadTrainingDay,
  onTrainingChanged,
}: TrainingCalendarEventProps) {
  const t = useTranslations("training");
  const trigger = useRef<HTMLButtonElement>(null);
  const checkbox = useRef<HTMLElement>(null);
  const [intent, setIntent] = useState<"edit" | "complete">("edit");
  const { loaded, pending, load, discard } = useTrainingDayActivity(
    loadTrainingDay,
    civilDate,
    activity.id,
  );
  const recordable =
    supportsRetrospectiveTrainingRecord(activity.type, activity.hasSession) &&
    (activity.status === "scheduled" || activity.status === "completed");
  function open(next: "edit" | "complete") {
    setIntent(next);
    void load();
  }
  return (
    <>
      <Item
        role="article"
        size="xs"
        variant="outline"
        className={styles.event}
        data-kind={activity.type}
      >
        {recordable ? (
          <span className={styles.eventCheckbox}>
            <TrainingCompletionCheckbox
              ref={checkbox}
              civilDate={civilDate}
              activity={activity}
              disabled={pending}
              onRequestCompletion={() => open("complete")}
            />
          </span>
        ) : null}
        <Button
          ref={trigger}
          className={styles.eventLink}
          variant="ghost"
          aria-busy={pending || undefined}
          disabled={pending}
          aria-label={t("editNamedActivity", { name: activity.name })}
          onClick={() => open("edit")}
        >
          <ItemContent className={styles.eventContent}>
            {!compact && (
              <span className={styles.eventTime}>
                {activity.actualStartTime ?? activity.plannedStartTime ?? t("timeUnknown")}
              </span>
            )}
            <ItemTitle className={styles.gridTitle}>{activity.name}</ItemTitle>
          </ItemContent>
        </Button>
      </Item>
      {loaded && intent === "complete" ? (
        <TrainingActivityCompletionDialog
          civilDate={civilDate}
          activity={loaded.activity}
          action={actions.controlActivity}
          mode="record_completed"
          snapshot={null}
          completionRequestedAt={null}
          executionChanged={false}
          triggerRef={checkbox}
          onClose={discard}
          onSaved={() => {
            discard();
            onTrainingChanged([civilDate]);
          }}
        />
      ) : null}
      {loaded && intent === "edit" ? (
        <TrainingActivityEditorContent
          activity={loaded.activity}
          civilDate={civilDate}
          availablePlan={loaded.availablePlan}
          actions={actions}
          triggerRef={trigger}
          onClose={discard}
          onCommitted={(target) => {
            discard();
            onTrainingChanged([...new Set([civilDate, target])]);
          }}
        />
      ) : null}
    </>
  );
}
