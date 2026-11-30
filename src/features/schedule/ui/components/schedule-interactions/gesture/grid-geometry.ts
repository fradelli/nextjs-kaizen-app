import { dayInterval, dayMinute, minutesPerDay, snapMinute } from "../../../schedule-minutes";
import { sideStripShare } from "../../../schedule-layout";
import type { Point } from "./schedule-gesture.types";

// The only module of the gesture that reads the page. The grid marks its parts with data attributes.
const loadedDays = '[data-schedule-day]:not([data-loading="true"])';

export function gridScroller() {
  return document.querySelector<HTMLElement>("[data-schedule-scroller]");
}

/** Day column and snapped minute under a point, when the point is over the visible grid. */
export function timeAt(point: Point) {
  const viewport = gridScroller()?.getBoundingClientRect();
  if (!viewport) return null;
  const top = Math.max(
    viewport.top,
    ...queryAll("[data-schedule-header]").map((node) => node.getBoundingClientRect().bottom),
  );
  if (!isWithin(point, { ...edges(viewport), top })) return null;
  const column = dayColumns().find((node) => isWithin(point, node.getBoundingClientRect()));
  if (!column) return null;
  return {
    column,
    minute: dayMinute(column.dataset.scheduleDay!) + snapMinute(minuteIn(column, point)),
  };
}

/** Task list under a point. */
export function groupAt(point: Point) {
  return queryAll("[data-schedule-group]").find((node) =>
    isWithin(point, node.getBoundingClientRect()),
  )?.dataset.scheduleGroup;
}

/**
 * Block under a point, with the layout from before the preview: cards that move aside must not
 * change the target.
 */
export function blockAt(column: HTMLElement, point: Point, exceptId?: string) {
  const rect = column.getBoundingClientRect();
  const x = (point.x - rect.left) / rect.width;
  const y = minuteIn(column, point);
  const slot = blockSlots(column).findLast(
    ({ id, start, end, left, right }) =>
      id !== exceptId && y >= start && y < end && x >= left && x < right,
  );
  if (!slot) return null;
  const { id, left, right } = slot;
  return { id, isSideStrip: x >= right - (right - left) * sideStripShare };
}

export function dayColumnOf(minute: number) {
  return dayColumns().find((column) => {
    const day = dayInterval(column.dataset.scheduleDay!);
    return minute >= day.start && minute < day.end;
  });
}

/** Blocks drawn to one side of an activity, from the nearest. */
export function blocksBeside(column: HTMLElement, activityId: string, side: -1 | 1) {
  const own = (
    column.querySelector("[data-schedule-preview]") ??
    column.querySelector(`[data-schedule-activity="${activityId}"]`)
  )?.getBoundingClientRect();
  if (!own) return [];
  return blockSlots(column)
    .map(({ id, node }) => ({
      id,
      distance: (node.getBoundingClientRect().left - own.left) * side,
    }))
    .filter(({ distance }) => distance > 0)
    .sort((one, other) => one.distance - other.distance)
    .map(({ id }) => id);
}

/** Point after an arrow, for a task carried by keyboard from the list. */
export function stepPoint(point: Point, key: string, steps: number): Point | null {
  const column = dayColumns()[0]?.getBoundingClientRect();
  const viewport = gridScroller()?.getBoundingClientRect();
  if (!column || !viewport) return null;
  if (!timeAt(point))
    return { x: column.left + 12, y: Math.max(column.top, viewport.top + 55) + 24 };
  const quarter = column.height / 96;
  const horizontal = { ArrowLeft: -1, ArrowRight: 1 }[key] ?? 0;
  const vertical = { ArrowUp: -1, ArrowDown: 1 }[key] ?? 0;
  return {
    x: point.x + horizontal * column.width,
    y: point.y + vertical * quarter * steps,
  };
}

export function revealPreview() {
  requestAnimationFrame(() =>
    document
      .querySelector("[data-schedule-preview]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
  );
}

export function isWithin(
  { x, y }: Point,
  { left, right, top, bottom }: { left: number; right: number; top: number; bottom: number },
) {
  return x >= left && x < right && y >= top && y < bottom;
}

function queryAll(selector: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)];
}

/** Hidden days have no size. */
function dayColumns() {
  return queryAll(loadedDays).filter((column) => column.getBoundingClientRect().width > 0);
}

function blockSlots(column: HTMLElement) {
  return [...column.querySelectorAll<HTMLElement>("[data-schedule-slot]")].map((node) => ({
    node,
    id: node.dataset.scheduleSlot!,
    start: Number(node.dataset.start),
    end: Number(node.dataset.end),
    left: Number(node.dataset.left),
    right: Number(node.dataset.right),
  }));
}

function minuteIn(column: HTMLElement, { y }: Point) {
  const rect = column.getBoundingClientRect();
  return ((y - rect.top) * minutesPerDay) / rect.height;
}

function edges({ left, right, top, bottom }: DOMRect) {
  return { left, right, top, bottom };
}
