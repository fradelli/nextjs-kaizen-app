import type { CalendarClock } from "../../hooks/use-calendar-clock";
import type { CalendarGridProps } from "../../calendar-grid.types";
import { useDayLabels } from "../../hooks/use-day-labels";
import styles from "../../calendar-grid.module.css";

export function CalendarDayHeaders({
  days,
  selectedDate,
  clock,
}: Pick<CalendarGridProps, "days" | "selectedDate"> & {
  clock: CalendarClock;
}) {
  const { formatWeekday } = useDayLabels();
  return (
    <div className={styles.dayHeaders} data-schedule-header>
      <span aria-hidden="true" />
      {days.map(({ civilDate }) => (
        <time
          key={civilDate}
          dateTime={civilDate}
          className={civilDate === selectedDate ? styles.selectedDay : styles.unselectedDay}
          data-future={Boolean(clock && civilDate > clock.date) || undefined}
          aria-current={clock?.date === civilDate ? "date" : undefined}
        >
          <span className={styles.weekday}>{formatWeekday(civilDate)}</span>
          <span className={styles.dayNumber}>{Number(civilDate.slice(-2))}</span>
        </time>
      ))}
    </div>
  );
}
