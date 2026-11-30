"use client";
import { useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import type { CalendarGridProps } from "./calendar-grid.types";
import { CalendarDayColumn } from "./components/calendar-day-column/calendar-day-column";
import { CalendarDayHeaders } from "./components/calendar-day-headers/calendar-day-headers";
import { CalendarDayList } from "./components/calendar-day-list/calendar-day-list";
import {
  CalendarDayNotes,
  type DayListRequest,
} from "./components/calendar-day-notes/calendar-day-notes";
import { CalendarTimeAxis } from "./components/calendar-time-axis/calendar-time-axis";
import { CalendarUntimedRow } from "./components/calendar-untimed-row/calendar-untimed-row";
import { useCalendarClock } from "./hooks/use-calendar-clock";
import { useDayLabels } from "./hooks/use-day-labels";
import { useGridScroll } from "./hooks/use-grid-scroll";
import styles from "./calendar-grid.module.css";

export function CalendarGrid({ days, selectedDate, view, ...training }: CalendarGridProps) {
  const t = useTranslations("training");
  const clock = useCalendarClock();
  const { formatDay } = useDayLabels();
  const { scroller, onScroll } = useGridScroll({ days, selectedDate });
  const [list, setList] = useState<DayListRequest | null>(null);
  const listedDay = list && days[list.index];
  return (
    <>
      <CalendarDayNotes days={days} selectedDate={selectedDate} view={view} onOpen={setList} />
      <div
        ref={scroller}
        data-schedule-scroller
        data-view={view}
        className={styles.scroller}
        tabIndex={0}
        onScroll={onScroll}
        aria-label={t("dayTimeline")}
        style={{ "--day-count": days.length } as CSSProperties}
      >
        <CalendarDayHeaders days={days} selectedDate={selectedDate} clock={clock} />
        <CalendarUntimedRow days={days} />
        <div className={styles.columns}>
          <CalendarTimeAxis clock={clock} />
          {days.map((day) => (
            <CalendarDayColumn
              key={day.civilDate}
              {...training}
              item={day}
              selected={day.civilDate === selectedDate}
              clock={clock}
              label={formatDay(day.civilDate)}
            />
          ))}
        </div>
      </div>
      {listedDay && (
        <CalendarDayList
          {...training}
          day={listedDay}
          briefOnly={list.briefOnly ?? false}
          onClose={() => setList(null)}
        />
      )}
    </>
  );
}
