import type { CSSProperties } from "react";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import {
  isBriefTrainingActivity,
  trainingActivityMinutes,
} from "@/features/training/ui/training-calendar";
import type { CalendarGridProps } from "../../calendar-grid.types";
import styles from "../../calendar-grid.module.css";

export type DayListRequest = { index: number; briefOnly?: boolean };

/** Rest reason and workouts that the grid does not draw at a time. */
export function CalendarDayNotes({
  days,
  selectedDate,
  view,
  onOpen,
}: Pick<CalendarGridProps, "days" | "selectedDate" | "view"> & {
  onOpen: (request: DayListRequest) => void;
}) {
  const t = useTranslations("training");
  const notes = days.map((day) => ({
    day,
    untimed: day.activities.filter((activity) => !trainingActivityMinutes(activity)).length,
    brief: day.activities.filter(isBriefTrainingActivity).length,
  }));
  if (!notes.some(({ day, untimed, brief }) => day.plannedRestReason || untimed || brief))
    return null;
  return (
    <div
      className={styles.dayNotes}
      data-view={view}
      style={{ "--day-count": days.length } as CSSProperties}
    >
      <span />
      {notes.map(({ day, untimed, brief }, index) => (
        <div
          key={day.civilDate}
          className={day.civilDate === selectedDate ? styles.selectedDay : styles.unselectedDay}
        >
          {day.plannedRestReason && <p>{day.plannedRestReason}</p>}
          {untimed > 0 && (
            <NoteButton onClick={() => onOpen({ index })}>
              {t("withoutTimeRange", { count: untimed })}
            </NoteButton>
          )}
          {brief > 0 && (
            <NoteButton onClick={() => onOpen({ index, briefOnly: true })}>
              {t("briefActivities", { count: brief })}
            </NoteButton>
          )}
        </div>
      ))}
    </div>
  );
}

function NoteButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <Button variant="ghost" tone="neutral" size="sm" type="button" onClick={onClick}>
      {children}
    </Button>
  );
}
