"use client";
import { memo } from "react";
import { placeWithin, topOf } from "../../../../schedule-layout";
import { useScheduleInteraction } from "../../../schedule-interactions/schedule-interactions.context";
import styles from "../../calendar-grid.module.css";
import { CalendarEntry } from "../calendar-entry/calendar-entry";
import { CalendarSlot } from "../calendar-slot/calendar-slot";
import { ScheduleInvalidInterval } from "../schedule-invalid-interval/schedule-invalid-interval";
import type { DayColumnProps } from "./calendar-day-column.types";
import { useDayPreview } from "./hooks/use-day-preview";
import { useTapSelection } from "./hooks/use-tap-selection";

// A saved change replaces only the affected days; the others do not draw again.
export const CalendarDayColumn = memo(function CalendarDayColumn({
  item: day,
  selected,
  clock,
  label,
  ...training
}: DayColumnProps) {
  const gesture = useScheduleInteraction();
  const { intent, preview, slots } = useDayPreview(day, gesture?.preview);
  const { selection, handlers } = useTapSelection(day);
  const past = Boolean(clock && day.civilDate < clock.date);
  const today = clock?.date === day.civilDate;
  return (
    <div
      data-schedule-day={day.civilDate}
      data-loading={day.state === "loading" ? "true" : undefined}
      className={`${styles.day} ${selected ? styles.selectedDay : styles.unselectedDay}`}
      {...handlers}
      onPointerDown={(event) => {
        if (day.state === "loading" || event.target !== event.currentTarget) return;
        if (gesture && event.pointerType !== "touch") gesture.beginSelection(event);
        else handlers.onPointerDown(event);
      }}
      data-today={today || undefined}
      data-weekend={new Date(`${day.civilDate}T00:00:00Z`).getUTCDay() % 6 === 0 || undefined}
      aria-label={label}
    >
      {intent && <ScheduleInvalidInterval intent={intent} date={day.civilDate} />}
      {selection && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bg-muted-foreground/25"
          style={placeWithin(selection)}
        />
      )}
      {slots.map((slot) => (
        <CalendarSlot
          key={slot.key}
          slot={slot}
          elapsed={past || Boolean(today && clock && slot.entry.end <= clock.minute)}
        >
          <CalendarEntry {...training} slot={slot} day={day} preview={preview} />
        </CalendarSlot>
      ))}
      {clock && <div className={styles.nowLine} style={{ top: topOf(clock.minute) }} />}
    </div>
  );
});
