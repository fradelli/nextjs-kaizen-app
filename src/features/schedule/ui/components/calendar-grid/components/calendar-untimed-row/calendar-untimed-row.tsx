import { ScheduleActivityCard } from "../../../schedule-activity-card/schedule-activity-card";
import type { CalendarGridProps } from "../../calendar-grid.types";
import styles from "../../calendar-grid.module.css";

/** Activities with a date and no time. */
export function CalendarUntimedRow({ days }: Pick<CalendarGridProps, "days">) {
  const untimed = days.map((day) => ({
    date: day.civilDate,
    activities: day.schedule?.activities.filter((row) => row.scheduledDate) ?? [],
  }));
  if (!untimed.some(({ activities }) => activities.length)) return null;
  return (
    <div className={styles.untimedRow} data-schedule-header>
      <span />
      {untimed.map(({ date, activities }) => (
        <div key={date} className={styles.untimedDay}>
          {activities.map((activity) => (
            <div key={activity.id} className={styles.untimedCard}>
              <ScheduleActivityCard activity={activity} date={date} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
