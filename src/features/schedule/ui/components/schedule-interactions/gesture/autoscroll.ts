import { gridScroller, isWithin } from "./grid-geometry";
import type { Point } from "./schedule-gesture.types";

const margin = { side: 28, top: 60, bottom: 28 };
const step = 8;

/** Scrolls the grid while a held point stays near its edges. It runs only during a gesture. */
export function createAutoscroll(heldPoint: () => Point | null) {
  let frame = 0;
  function tick() {
    const point = heldPoint();
    frame = point ? requestAnimationFrame(tick) : 0;
    if (point) scrollTowards(point);
  }
  return {
    start() {
      if (!frame) frame = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}

function scrollTowards(point: Point) {
  const scroller = gridScroller();
  const rect = scroller?.getBoundingClientRect();
  if (!scroller || !rect || !isWithin(point, rect)) return;
  scroller.scrollBy(
    direction(point.x, rect.left + margin.side, rect.right - margin.side) * step,
    direction(point.y, rect.top + margin.top, rect.bottom - margin.bottom) * step,
  );
}

function direction(value: number, low: number, high: number) {
  if (value < low) return -1;
  return value > high ? 1 : 0;
}
