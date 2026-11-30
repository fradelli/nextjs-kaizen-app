import type { CSSProperties } from "react";
import {
  dayMinute,
  duration,
  instantMinute,
  minutesPerDay,
  type Interval,
} from "./schedule-minutes";

/** Right part of a block where a dropped activity stays beside it instead of going inside. */
export const sideStripShare = 0.3;

export function positionIntervals<T>(
  entries: readonly { item: T; id: string; start: number; end: number }[],
) {
  const sorted = [...entries].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  let group: ((typeof sorted)[number] & { lane: number })[] = [];
  let groupEnd = 0;
  let lanes: number[] = [];
  const result: ((typeof sorted)[number] & { lane: number; laneCount: number })[] = [];
  const finish = () =>
    result.push(...group.map((entry) => ({ ...entry, laneCount: lanes.length })));
  for (const entry of sorted) {
    if (entry.start >= groupEnd) {
      finish();
      group = [];
      lanes = [];
    }
    let lane = lanes.findIndex((end) => end <= entry.start);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = entry.end;
    group.push({ ...entry, lane });
    groupEnd = group.length === 1 ? entry.end : Math.max(groupEnd, entry.end);
  }
  finish();
  return result;
}

/** Minutes of a day taken by an interval. */
export function clipToDay(date: string, start: string, end: string): Interval {
  const midnight = dayMinute(date);
  return {
    start: Math.max(0, instantMinute(start) - midnight),
    end: Math.min(minutesPerDay, instantMinute(end) - midnight),
  };
}

const wholeDay: Interval = { start: 0, end: minutesPerDay };
/** Vertical place of an interval inside another one. */
export function placeWithin(interval: Interval, outer: Interval = wholeDay): CSSProperties {
  return {
    top: `${((interval.start - outer.start) / duration(outer)) * 100}%`,
    height: `${(duration(interval) / duration(outer)) * 100}%`,
  };
}

/** Vertical place of a minute in its day. */
export function topOf(minute: number) {
  return placeWithin({ start: minute, end: minute }).top;
}

type InstantInterval = { startsAt: string | null; endsAt: string | null };
/** Whether a linked item is drawn inside its block instead of on its own. */
export function isInside(item: InstantInterval, block: InstantInterval | undefined) {
  return (
    !!item.startsAt &&
    !!item.endsAt &&
    !!block?.startsAt &&
    !!block.endsAt &&
    instantMinute(item.startsAt) >= instantMinute(block.startsAt) &&
    instantMinute(item.endsAt) <= instantMinute(block.endsAt)
  );
}
