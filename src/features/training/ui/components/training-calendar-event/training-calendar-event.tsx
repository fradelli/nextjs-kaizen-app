"use client";
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Item, ItemContent, ItemTitle } from "@fradelli/ui/item";
import { Button } from "@fradelli/ui/button";
import { useTrainingDayActivity } from "../../hooks/use-training-day-activity";
import { TrainingActivityEditorContent } from "../training-day-page/components/training-activity-editor-content/training-activity-editor-content";
import type { TrainingCalendarEventProps } from "./training-calendar-event.types";
import styles from "./training-calendar-event.module.css";

/** Card of a workout in the grid. It opens the editor. */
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
  const { loaded, pending, load, discard } = useTrainingDayActivity(
    loadTrainingDay,
    civilDate,
    activity.id,
  );
  return (
    <>
      <Item
        role="article"
        size="xs"
        variant="outline"
        className={styles.event}
        data-kind={activity.type}
      >
        <Button
          ref={trigger}
          className={styles.eventLink}
          variant="ghost"
          aria-busy={pending || undefined}
          disabled={pending}
          aria-label={t("editNamedActivity", { name: activity.name })}
          onClick={load}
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
      {loaded && (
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
      )}
    </>
  );
}
