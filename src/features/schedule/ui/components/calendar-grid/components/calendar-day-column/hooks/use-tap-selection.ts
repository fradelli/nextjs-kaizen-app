import { useEffect, useState, type PointerEvent } from "react";
import { useScheduleEditorAction } from "../../../../schedule-workspace/schedule-workspace.context";
import {
  clockTime,
  minutesPerDay,
  snapMinutes,
  type Interval,
} from "../../../../../schedule-minutes";
import type { VisibleDay } from "../../../../calendar-range/calendar-range.types";

const slotsPerDay = minutesPerDay / snapMinutes;
// A selection needs an end inside the same day.
const lastSlot = slotsPerDay - 2;

/** Selection inside one day: a tap on touch screens, where a swipe must keep scrolling the grid. */
export function useTapSelection(day: VisibleDay) {
  const [range, setRange] = useState<{ anchor: number; slot: number; pointer: number } | null>(
    null,
  );
  const setEditor = useScheduleEditorAction();
  const selecting = range !== null;
  useEffect(() => {
    if (!selecting) return;
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRange(null);
    };
    window.addEventListener("keydown", cancelOnEscape);
    return () => window.removeEventListener("keydown", cancelOnEscape);
  }, [selecting]);

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || !event.isPrimary) return;
      const slot = slotAt(event);
      if (slot > lastSlot) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setRange({ anchor: slot, slot, pointer: event.pointerId });
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (range?.pointer !== event.pointerId) return;
      const slot = Math.min(lastSlot, slotAt(event));
      if (slot !== range.slot) setRange({ ...range, slot });
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (range?.pointer !== event.pointerId) return;
      setRange(null);
      if (!isOver(event)) return;
      const { start, end } = intervalOf(range.anchor, Math.min(lastSlot, slotAt(event)));
      setEditor({
        kind: "activity",
        date: day.civilDate,
        start: clockTime(start),
        end: clockTime(end),
      });
    },
    onPointerCancel: () => setRange(null),
    onLostPointerCapture: () => setRange(null),
  };
  return { selection: range && intervalOf(range.anchor, range.slot), handlers };
}

function slotAt({ currentTarget, clientY }: PointerEvent<HTMLElement>) {
  const rect = currentTarget.getBoundingClientRect();
  const slot = Math.floor(((clientY - rect.top) * slotsPerDay) / rect.height);
  return Math.max(0, Math.min(slotsPerDay - 1, slot));
}

function isOver({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
  return clientX >= left && clientX < right && clientY >= top && clientY < bottom;
}

function intervalOf(anchor: number, slot: number): Interval {
  return {
    start: Math.min(anchor, slot) * snapMinutes,
    end: (Math.max(anchor, slot) + 1) * snapMinutes,
  };
}
