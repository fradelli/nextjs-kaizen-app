import { useCallback, useEffect, useRef } from "react";
import type { DragStartEvent, DragMoveEvent, DragEndEvent } from "@dnd-kit/react";
import type { ScheduleRange } from "../../../../application/schedule-range";
import type {
  ScheduleActivity,
  ScheduleTodo,
} from "../../schedule-workspace/schedule-workspace.types";
import type {
  ScheduleIntent,
  SchedulePoint,
  SchedulePreviewStore,
} from "../schedule-interactions.types";
import {
  canEnter,
  dayMinute,
  instantMinute,
  isDurationChanged,
  isUnchanged,
  minuteInstant,
  snapMinute,
  stepInterval,
  validateIntent,
} from "../schedule-interactions.utils";

import { isInside } from "../../../schedule-layout";

type Gesture = {
  kind: ScheduleIntent["kind"];
  anchor: number;
  offset: number;
  edge?: "start" | "end";
  point: SchedulePoint;
  pointerId?: number;
  keyboard?: boolean;
  activity?: ScheduleActivity;
  todo?: ScheduleTodo;
  /** Chosen by keyboard, which does not follow a point of the grid. */
  /** Started by Shift on a focused card, and finished when Shift is released. */
  shiftHeld?: boolean;
  placement?: { start: number; end: number; parent?: ScheduleActivity };
};
/** Right part of a block where a dropped activity stays beside it instead of going inside. */
export const sideStripShare = 0.3;

export function useScheduleGesture(
  range: ScheduleRange,
  disabled: boolean,
  store: SchedulePreviewStore,
  propose: (intent: ScheduleIntent) => void,
) {
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  // The drag library reports starts and moves late, even after the release; this is never stale.
  const lastPointer = useRef<SchedulePoint | null>(null);
  const pressPoint = useRef<SchedulePoint | null>(null);
  const startAutoscroll = useRef(() => {});
  const latest = useRef({ range, disabled, propose });
  useEffect(() => {
    latest.current = { range, disabled, propose };
  }, [range, disabled, propose]);
  const hit = useCallback((point: SchedulePoint) => {
    const viewport = document
      .querySelector<HTMLElement>("[data-schedule-scroller]")
      ?.getBoundingClientRect();
    const headerBottom = Math.max(
      viewport?.top ?? 0,
      ...[...document.querySelectorAll("[data-schedule-header]")].map(
        (node) => node.getBoundingClientRect().bottom,
      ),
    );
    if (
      !viewport ||
      point.x < viewport.left ||
      point.x >= viewport.right ||
      point.y < headerBottom ||
      point.y >= viewport.bottom
    )
      return null;
    for (const column of document.querySelectorAll<HTMLElement>(
      '[data-schedule-day]:not([data-loading="true"])',
    )) {
      const rect = column.getBoundingClientRect();
      if (
        rect.width &&
        rect.height &&
        point.x >= rect.left &&
        point.x < rect.right &&
        point.y >= rect.top &&
        point.y <= rect.bottom
      )
        return {
          column,
          minute:
            dayMinute(column.dataset.scheduleDay!) +
            snapMinute(((point.y - rect.top) * 1440) / rect.height),
        };
    }
    return null;
  }, []);
  const cancel = useCallback(() => {
    gesture.current = null;
    suppressClick.current = false;
    store.set(null);
  }, [store]);
  // Reads the layout from before the preview: cards that move aside must not change the target.
  const blockAt = useCallback((column: HTMLElement, point: SchedulePoint, except?: string) => {
    const rect = column.getBoundingClientRect();
    const x = (point.x - rect.left) / rect.width;
    const y = ((point.y - rect.top) * 1440) / rect.height;
    const slot = [...column.querySelectorAll<HTMLElement>("[data-schedule-slot]")].findLast(
      ({ dataset: { scheduleSlot, start, end, left, right } }) =>
        scheduleSlot !== except &&
        y >= Number(start) &&
        y < Number(end) &&
        x >= Number(left) &&
        x < Number(right),
    );
    const block = latest.current.range.activities.find(
      (row) => row.id === slot?.dataset.scheduleSlot && row.startsAt && row.endsAt,
    );
    if (!slot || !block) return null;
    const left = Number(slot.dataset.left);
    const right = Number(slot.dataset.right);
    return { block, sideStrip: x >= right - (right - left) * sideStripShare };
  }, []);
  const receivingBlock = useCallback(
    (current: Gesture, column: HTMLElement, point: SchedulePoint) => {
      const activity = current.activity!;
      const target = blockAt(column, point, activity.id);
      return target && !target.sideStrip && canEnter(activity, target.block)
        ? target.block
        : undefined;
    },
    [blockAt],
  );
  const dayColumn = (minute: number) =>
    [
      ...document.querySelectorAll<HTMLElement>('[data-schedule-day]:not([data-loading="true"])'),
    ].find((column) => {
      const origin = dayMinute(column.dataset.scheduleDay!);
      return minute >= origin && minute < origin + 1440 && column.getBoundingClientRect().width > 0;
    });
  /** Nearest block drawn to that side of the activity that can receive it at its time. */
  const blockBeside = (
    activity: ScheduleActivity,
    { start, end }: { start: number; end: number },
    side: -1 | 1,
  ) => {
    const column = dayColumn(start);
    const own = (
      column?.querySelector("[data-schedule-preview]") ??
      column?.querySelector(`[data-schedule-activity="${activity.id}"]`)
    )?.getBoundingClientRect();
    if (!column || !own) return undefined;
    const placed = { ...activity, startsAt: minuteInstant(start), endsAt: minuteInstant(end) };
    return [...column.querySelectorAll<HTMLElement>("[data-schedule-slot]")]
      .flatMap((slot) => {
        const block = latest.current.range.activities.find(
          (row) => row.id === slot.dataset.scheduleSlot,
        );
        const distance = (slot.getBoundingClientRect().left - own.left) * side;
        return block && distance > 0 && canEnter(placed, block) && isInside(placed, block)
          ? [{ block, distance }]
          : [];
      })
      .sort((one, other) => one.distance - other.distance)[0]?.block;
  };
  const update = useCallback(
    (point: SchedulePoint) => {
      const current = gesture.current;
      if (!current) return;
      if (latest.current.disabled) {
        cancel();
        return;
      }
      if (
        current.activity &&
        !latest.current.range.activities.some(
          (row) => row.id === current.activity!.id && row.revision === current.activity!.revision,
        )
      ) {
        cancel();
        return;
      }
      current.point = point;
      if (current.placement && current.activity) {
        const { start, end, parent } = current.placement;
        const intent: ScheduleIntent = {
          kind: "move",
          activity: current.activity,
          start,
          end,
          parent,
        };
        // Linked items keep their times when the duration changes, as with the edges.
        if (current.activity.linkedCount > 0 && isDurationChanged(intent)) intent.kind = "resize";
        store.set(validateIntent(intent, latest.current.range));
        return;
      }
      if (current.todo) {
        const group = [...document.querySelectorAll<HTMLElement>("[data-schedule-group]")].find(
          (node) => {
            const rect = node.getBoundingClientRect();
            return (
              point.x >= rect.left &&
              point.x < rect.right &&
              point.y >= rect.top &&
              point.y < rect.bottom
            );
          },
        );
        if (group) {
          store.set({
            kind: "group",
            todo: current.todo,
            listId: group.dataset.scheduleGroup,
            start: 0,
            end: 15,
          });
          return;
        }
      }
      const target = hit(point);
      if (!target) {
        store.set(null);
        return;
      }
      let intent: ScheduleIntent;
      if (current.todo) {
        const parent = blockAt(target.column, point)?.block;
        intent = {
          kind: "reserve",
          todo: current.todo,
          parent,
          start: target.minute,
          end: target.minute + (current.todo.estimatedMinutes ?? 30),
        };
      } else if (current.activity) {
        const from = instantMinute(current.activity.startsAt!);
        const to = instantMinute(current.activity.endsAt!);
        const moved = target.minute - current.offset;
        intent =
          current.kind === "resize"
            ? {
                kind: "resize",
                activity: current.activity,
                start: current.edge === "start" ? target.minute : from,
                end: current.edge === "start" ? to : target.minute,
              }
            : {
                kind: "move",
                activity: current.activity,
                parent: receivingBlock(current, target.column, point),
                start: moved,
                end: moved + to - from,
              };
      } else {
        const start = Math.min(current.anchor, target.minute);
        intent = {
          kind: "create",
          start,
          end: Math.max(start + 15, current.anchor, target.minute),
        };
      }
      store.set(validateIntent(intent, latest.current.range));
    },
    [blockAt, cancel, hit, receivingBlock, store],
  );
  const finish = useCallback(() => {
    const intent = store.get();
    cancel();
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 150);
    if (intent && !isUnchanged(intent)) latest.current.propose(intent);
  }, [cancel, store]);
  useEffect(() => {
    const track = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      lastPointer.current = { x: event.clientX, y: event.clientY };
      if (event.type === "pointerdown") pressPoint.current = lastPointer.current;
    };
    const tracked = ["pointerdown", "pointermove", "pointerup"] as const;
    tracked.forEach((type) => window.addEventListener(type, track, true));
    const move = (event: PointerEvent) => {
      const current = gesture.current;
      if (
        current &&
        !current.keyboard &&
        (current.pointerId === undefined || current.pointerId === event.pointerId)
      )
        update({ x: event.clientX, y: event.clientY });
    };
    const up = (event: PointerEvent) => {
      if (gesture.current?.pointerId !== event.pointerId) return;
      update({ x: event.clientX, y: event.clientY });
      finish();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    const release = (event: KeyboardEvent) => {
      if (event.key === "Shift" && gesture.current?.shiftHeld) finish();
    };
    const scroll = () => {
      if (gesture.current) update(gesture.current.point);
    };
    let frame = 0;
    const tick = () => {
      const current = gesture.current;
      if (current?.pointerId === undefined) {
        frame = 0;
        return;
      }
      const scroller = document.querySelector<HTMLElement>("[data-schedule-scroller]");
      if (scroller) {
        const rect = scroller.getBoundingClientRect();
        const { x, y } = current.point;
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
          scroller.scrollBy(
            x < rect.left + 28 ? -8 : x > rect.right - 28 ? 8 : 0,
            y < rect.top + 60 ? -8 : y > rect.bottom - 28 ? 8 : 0,
          );
      }
      frame = requestAnimationFrame(tick);
    };
    startAutoscroll.current = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", release);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      cancelAnimationFrame(frame);
      tracked.forEach((type) => window.removeEventListener(type, track, true));
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", release);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [cancel, finish, update]);
  useEffect(() => {
    if (disabled && gesture.current) cancel();
  }, [disabled, cancel]);
  const beginPointer = useCallback(
    (event: React.PointerEvent, activity?: ScheduleActivity, edge: "start" | "end" = "end") => {
      if (latest.current.disabled || event.button !== 0 || !event.isPrimary) return;
      const point = { x: event.clientX, y: event.clientY };
      const target = hit(point);
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      gesture.current = {
        kind: activity ? "resize" : "create",
        activity,
        edge,
        anchor: target.minute,
        offset: 0,
        point,
        pointerId: event.pointerId,
      };
      startAutoscroll.current();
      update(point);
    },
    [hit, update],
  );
  const placementOf = (activity: ScheduleActivity) => {
    const linked = latest.current.range.activities.find(
      (row) => row.id === activity.parentActivityId,
    );
    return {
      start: instantMinute(activity.startsAt!),
      end: instantMinute(activity.endsAt!),
      parent: isInside(activity, linked) ? linked : undefined,
    };
  };
  const stepPlacement = (event: Pick<KeyboardEvent, "key" | "shiftKey" | "altKey">) => {
    const current = gesture.current;
    if (!current?.placement || !current.activity) return;
    const { placement } = current;
    if (event.shiftKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      placement.parent = placement.parent
        ? undefined
        : blockBeside(current.activity, placement, event.key === "ArrowLeft" ? -1 : 1);
    } else {
      const next = stepInterval(placement, event);
      if (!event.shiftKey && !dayColumn(next.start)) return;
      const { parent } = placement;
      current.placement = {
        ...next,
        parent:
          parent &&
          next.start >= instantMinute(parent.startsAt!) &&
          next.end <= instantMinute(parent.endsAt!)
            ? parent
            : undefined,
      };
    }
    update(current.point);
    requestAnimationFrame(() =>
      document
        .querySelector("[data-schedule-preview]")
        ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
    );
  };
  // Shift and an arrow on a focused card need no pick up: releasing Shift saves.
  const pressKey = (event: React.KeyboardEvent, activity: ScheduleActivity) => {
    const current = gesture.current;
    if (
      !event.shiftKey ||
      !event.key.startsWith("Arrow") ||
      latest.current.disabled ||
      !activity.startsAt ||
      !activity.endsAt ||
      (current && !current.shiftHeld)
    )
      return;
    event.preventDefault();
    if (!current)
      gesture.current = {
        kind: "move",
        activity,
        keyboard: true,
        shiftHeld: true,
        anchor: 0,
        offset: 0,
        point: { x: 0, y: 0 },
        placement: placementOf(activity),
      };
    stepPlacement(event);
  };
  const onDragStart = (event: DragStartEvent) => {
    const source = event.operation.source;
    if (!source) return;
    const activity = source.data.activity as ScheduleActivity | undefined;
    const todo = source.data.todo as ScheduleTodo | undefined;
    if (!activity && !todo) return;
    const activator = event.operation.activatorEvent;
    const keyboard = activator instanceof KeyboardEvent;
    const rect = source.element?.getBoundingClientRect();
    const point =
      activator instanceof PointerEvent
        ? // The activator is the first move, which may already be far from the held point.
          (pressPoint.current ?? { x: activator.clientX, y: activator.clientY })
        : { x: (rect?.left ?? 0) + 10, y: (rect?.top ?? 0) + 4 };
    const target = hit(point);
    gesture.current = {
      kind: activity ? "move" : "reserve",
      activity,
      todo,
      keyboard,
      point,
      anchor: target?.minute ?? 0,
      offset: activity && target ? target.minute - instantMinute(activity.startsAt!) : 0,
    };
    if (keyboard && activity) gesture.current.placement = placementOf(activity);
    suppressClick.current = true;
    update(keyboard ? point : (lastPointer.current ?? point));
  };
  const onDragMove = (event: DragMoveEvent) => {
    const current = gesture.current;
    if (!current) return;
    if (current.keyboard && event.nativeEvent instanceof KeyboardEvent) {
      event.preventDefault();
      const { key, shiftKey } = event.nativeEvent;
      if (current.placement) {
        stepPlacement(event.nativeEvent);
        return;
      }
      const column = document
        .querySelector<HTMLElement>('[data-schedule-day]:not([data-loading="true"])')
        ?.getBoundingClientRect();
      if (!column) return;
      const point = {
        x:
          current.point.x +
          (key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0) * column.width,
        y:
          current.point.y +
          (((key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0) * column.height) / 96) *
            (shiftKey ? 4 : 1),
      };
      if (current.todo && !hit(current.point)) {
        point.x = column.left + 12;
        const viewport = document
          .querySelector("[data-schedule-scroller]")!
          .getBoundingClientRect();
        point.y = Math.max(column.top, viewport.top + 55) + 24;
      }
      update(point);
    } else if (event.nativeEvent instanceof PointerEvent)
      update(lastPointer.current ?? { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY });
  };
  const onDragEnd = (event: DragEndEvent) => {
    if (event.canceled) {
      cancel();
      return;
    }
    if (lastPointer.current && !gesture.current?.keyboard) update(lastPointer.current);
    finish();
  };
  return { beginPointer, pressKey, cancel, suppressClick, onDragStart, onDragMove, onDragEnd };
}
