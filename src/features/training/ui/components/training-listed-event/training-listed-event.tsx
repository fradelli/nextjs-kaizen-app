"use client";
import { useEffect, useEffectEvent } from "react";
import { Button } from "@fradelli/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@fradelli/ui/card";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useTrainingActivityDraft } from "../../hooks/use-training-activity-draft/use-training-activity-draft";
import { useTrainingDayActivity } from "../../hooks/use-training-day-activity";
import { TrainingActivityMenu } from "../training-activity-menu/training-activity-menu";
import { TrainingCalendarEvent } from "../training-calendar-event/training-calendar-event";
import type { TrainingCalendarEventProps } from "../training-calendar-event/training-calendar-event.types";
import type { TrainingActivityCardProps } from "../training-day-page/components/training-activity-card/training-activity-card.types";
import { TrainingActivityControls } from "../training-day-page/components/training-activity-controls/training-activity-controls";
import styles from "../training-calendar-event/training-calendar-event.module.css";

const statusKeys = {
  scheduled: "notStarted",
  in_progress: "inProgress",
  paused: "paused",
  completed: "completed",
  skipped: "skipped",
} as const;

/** Workout of a list, with its state and actions. Until they load it has the card of the grid. */
export function TrainingListedEvent(props: TrainingCalendarEventProps) {
  const { activity, civilDate, actions, loadTrainingDay } = props;
  const { loaded, pending, load } = useTrainingDayActivity(loadTrainingDay, civilDate, activity.id);
  const loadOnOpen = useEffectEvent(load);
  // A save or a reload brings a new revision to the schedule, and the loaded copy follows it.
  useEffect(() => {
    void loadOnOpen();
  }, [activity.revision, activity.status]);
  if (!loaded)
    return (
      // The loaded card replaces this one, so a dialog opened from it would be lost.
      <div className={styles.loading} inert={pending}>
        <TrainingCalendarEvent {...props} />
      </div>
    );
  return <ListedActivity {...loaded} civilDate={civilDate} actions={actions} />;
}

function ListedActivity({
  activity,
  civilDate,
  actions,
  availablePlan = null,
}: TrainingActivityCardProps) {
  const t = useTranslations("training");
  const execution = useTrainingActivityDraft({ activity, civilDate });
  const start = activity.actualStartTime ?? activity.plannedStartTime;
  const end = activity.actualEndTime ?? activity.plannedEndTime;
  const label = `${activity.name} · ${start ?? t("timeUnknown")}`;
  const status =
    activity.status === "completed"
      ? activity.status
      : (execution.draft?.status ?? activity.status);
  const hasSession = Boolean(activity.structured || activity.preparationSession);
  return (
    <Card
      role="article"
      surface="solid"
      size="sm"
      className={styles.listItem}
      data-kind={activity.type}
    >
      <CardHeader className={styles.eventHeading}>
        {hasSession ? (
          <CardTitle asChild>
            <Button variant="ghost" asChild className={styles.eventTitle}>
              <Link
                prefetch={false}
                href={`/workout/activity/${encodeURIComponent(activity.id)}?date=${civilDate}`}
                aria-label={label}
              >
                {activity.name}
              </Link>
            </Button>
          </CardTitle>
        ) : (
          <CardTitle className={styles.eventTitle}>{activity.name}</CardTitle>
        )}

        <TrainingActivityMenu
          civilDate={civilDate}
          activity={activity}
          availablePlan={availablePlan}
          actions={actions}
        />
      </CardHeader>
      <CardDescription className={styles.metadata}>
        <span>
          {start ?? t("timeUnknown")}
          {end ? `–${end}` : ""}
        </span>
        <span>{t(statusKeys[status])}</span>
        {activity.source === "manual" ? <span>{t("outsidePlan")}</span> : null}
      </CardDescription>
      {!hasSession ? (
        <TrainingActivityControls
          civilDate={civilDate}
          activity={activity}
          action={actions.controlActivity}
          showLabel
        />
      ) : null}
    </Card>
  );
}
