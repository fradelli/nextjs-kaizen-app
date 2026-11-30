import { useTranslations } from "next-intl";
import { TrainingActivityModal } from "@/features/training/ui/components/training-day-page/components/training-activity-modal/training-activity-modal";
import { TrainingListedEvent } from "@/features/training/ui/components/training-listed-event/training-listed-event";
import { isBriefTrainingActivity } from "@/features/training/ui/training-calendar";
import type { CalendarTraining } from "../../calendar-grid.types";
import type { VisibleDay } from "../../../calendar-range/calendar-range.types";
import { useDayLabels } from "../../hooks/use-day-labels";
import styles from "../../calendar-grid.module.css";

/** Workouts of a day in a dialog, when the grid does not draw them at a time. */
export function CalendarDayList({
  day,
  briefOnly,
  onClose,
  ...training
}: CalendarTraining & {
  day: VisibleDay;
  briefOnly: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("training");
  const { formatDay } = useDayLabels();
  const date = formatDay(day.civilDate);
  const activities = briefOnly ? day.activities.filter(isBriefTrainingActivity) : day.activities;
  return (
    <TrainingActivityModal
      busy={false}
      title={briefOnly ? t("briefActivitiesTitle", { date }) : date}
      footer={null}
      onRequestClose={onClose}
    >
      <div className={styles.dayList}>
        {activities.length ? (
          activities.map((activity) => (
            <TrainingListedEvent
              key={activity.id}
              {...training}
              activity={activity}
              civilDate={day.civilDate}
            />
          ))
        ) : (
          <p>{day.plannedRestReason ?? t("noActivities")}</p>
        )}
      </div>
    </TrainingActivityModal>
  );
}
