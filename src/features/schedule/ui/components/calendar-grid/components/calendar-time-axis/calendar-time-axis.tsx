import type { CalendarClock } from "../../hooks/use-calendar-clock";
import { topOf } from "../../../../schedule-layout";
import styles from "../../calendar-grid.module.css";

const hours = Array.from({ length: 23 }, (_, index) => index + 1);
/** An hour this close to the current time would overlap its label. */
const nowLabelMinutes = 12;

export function CalendarTimeAxis({ clock }: { clock: CalendarClock }) {
  return (
    <div className={styles.axis}>
      {hours.map((hour) => (
        <span
          key={hour}
          style={{ top: topOf(hour * 60) }}
          hidden={Boolean(clock && Math.abs(hour * 60 - clock.minute) < nowLabelMinutes)}
        >
          {String(hour).padStart(2, "0")}:00
        </span>
      ))}
      {clock && (
        <time className={styles.nowLabel} style={{ top: topOf(clock.minute) }}>
          {clock.label}
        </time>
      )}
    </div>
  );
}
