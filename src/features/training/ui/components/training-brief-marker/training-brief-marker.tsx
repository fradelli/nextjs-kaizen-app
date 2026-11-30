import type { TrainingCalendarActivityDto } from "../../../application/training-calendar-dto";
import styles from "../training-calendar-event/training-calendar-event.module.css";

/** Workout too short for a card; the notes of the day open it. */
export function TrainingBriefMarker({ type }: Pick<TrainingCalendarActivityDto, "type">) {
  return <span className={styles.briefMarker} data-kind={type} aria-hidden="true" />;
}
