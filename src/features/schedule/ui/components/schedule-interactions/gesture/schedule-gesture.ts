import type { PointerEvent as ReactPointerEvent } from "react";
import type { DragEndEvent, DragMoveEvent, DragStartEvent } from "@dnd-kit/react";
import type { ScheduleActivity, ScheduleReservation } from "../../../../application/schedule-range";
import { isTimed, isUnchanged, type TimedActivity } from "../../../schedule-intent";
import { instantMinute } from "../../../schedule-minutes";
import type { SchedulePreviewStore } from "../../../schedule-preview-store";
import { createAutoscroll } from "./autoscroll";
import { readGesture } from "./gesture-intent";
import { revealPreview, stepPoint, timeAt } from "./grid-geometry";
import { isArrow, savedPlacement, stepPlacement, type ArrowPress } from "./keyboard-placement";
import type { TodoItem } from "../../../../application/todo-list-page";
import type { Edge, Gesture, GestureSources, Point } from "./schedule-gesture.types";

export type ScheduleGesture = ReturnType<typeof createScheduleGesture>;

/** The browser sends a click after a drag; it must not open the editor. */
const clickAfterDropMs = 150;

/**
 * Life of one gesture at a time: it starts, follows the pointer or the keys, and ends with an intent
 * or without changes. It keeps no React state, so moving the pointer renders only the preview.
 */
export function createScheduleGesture(preview: SchedulePreviewStore) {
  let sources: GestureSources | null = null;
  let gesture: Gesture | null = null;
  let clickSuppressed = false;
  // The drag library reports starts and moves late, even after the release; these are never stale.
  let lastPointer: Point | null = null;
  let pressPoint: Point | null = null;
  const autoscroll = createAutoscroll(() =>
    gesture && "pointerId" in gesture ? gesture.point : null,
  );

  function cancel() {
    if (!gesture) return;
    gesture = null;
    clickSuppressed = false;
    preview.set(null);
  }

  function refresh(point?: Point) {
    if (!gesture || !sources) return;
    if (sources.disabled || isStale(gesture, sources)) {
      cancel();
      return;
    }
    if (point && "point" in gesture) gesture.point = point;
    preview.set(readGesture(gesture, sources));
  }

  function finish() {
    if (!gesture) return;
    const intent = preview.get();
    cancel();
    clickSuppressed = true;
    window.setTimeout(() => {
      clickSuppressed = false;
    }, clickAfterDropMs);
    if (intent && !isUnchanged(intent)) sources?.propose(intent);
  }

  function beginPointer(
    event: ReactPointerEvent,
    start: (pointerId: number, point: Point, minute: number) => Gesture,
  ) {
    if (!sources || sources.disabled || event.button !== 0 || !event.isPrimary) return;
    const point = pointOf(event);
    const target = timeAt(point);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    gesture = start(event.pointerId, point, target.minute);
    autoscroll.start();
    refresh();
  }

  function pressArrow(press: ArrowPress) {
    if (gesture?.kind !== "place" || !sources) return;
    gesture.placement = stepPlacement(gesture.activity, gesture.placement, press, sources.range);
    refresh();
    revealPreview();
  }

  function dragGesture(event: DragStartEvent): Gesture | null {
    const { source, activatorEvent } = event.operation;
    const activity = source?.data.activity as ScheduleActivity | undefined;
    const todo = source?.data.todo as TodoItem | undefined;
    const reservation = source?.data.reservation as ScheduleReservation | undefined;
    const keyboard = activatorEvent instanceof KeyboardEvent;
    if (activity && isTimed(activity) && keyboard)
      return {
        kind: "place",
        activity,
        placement: savedPlacement(activity, sources!.range),
        shiftHeld: false,
      };
    // The activator is the first move, which may already be far from the held point.
    const point =
      activatorEvent instanceof PointerEvent
        ? (pressPoint ?? pointOf(activatorEvent))
        : cornerOf(source?.element);
    if (todo) return { kind: "schedule", todo, point, keyboard };
    const target = timeAt(point);
    const grip = (startsAt: string) => (target ? target.minute - instantMinute(startsAt) : 0);
    // The editor moves a reservation by keyboard.
    if (reservation)
      return keyboard
        ? null
        : { kind: "reservation-move", reservation, point, grip: grip(reservation.startsAt) };
    if (!activity || !isTimed(activity)) return null;
    return { kind: "move", activity, point, grip: grip(activity.startsAt) };
  }

  return {
    preview,
    suppressesClick: () => clickSuppressed,

    sync(next: GestureSources) {
      sources = next;
      if (next.disabled) cancel();
    },

    beginSelection(event: ReactPointerEvent) {
      beginPointer(event, (pointerId, point, anchor) => ({
        kind: "select",
        pointerId,
        point,
        anchor,
      }));
    },

    beginResize(event: ReactPointerEvent, activity: TimedActivity, edge: Edge) {
      beginPointer(event, (pointerId, point) => ({
        kind: "resize",
        pointerId,
        point,
        activity,
        edge,
      }));
    },

    beginReservationResize(event: ReactPointerEvent, reservation: ScheduleReservation, edge: Edge) {
      beginPointer(event, (pointerId, point) => ({
        kind: "reservation-resize",
        pointerId,
        point,
        reservation,
        edge,
      }));
    },

    /** Shift and an arrow on a focused card need no pick up: releasing Shift saves. */
    pressKey(event: ArrowPress & { preventDefault: () => void }, activity: ScheduleActivity) {
      if (!sources || sources.disabled || !event.shiftKey || !isArrow(event.key)) return;
      if (!isTimed(activity)) return;
      if (gesture && !(gesture.kind === "place" && gesture.shiftHeld)) return;
      event.preventDefault();
      gesture ??= {
        kind: "place",
        activity,
        placement: savedPlacement(activity, sources.range),
        shiftHeld: true,
      };
      pressArrow(event);
    },

    onDragStart(event: DragStartEvent) {
      if (!sources) return;
      gesture = dragGesture(event);
      if (!gesture) return;
      clickSuppressed = true;
      refresh(followsPointer(gesture) && lastPointer ? lastPointer : undefined);
    },

    onDragMove(event: DragMoveEvent) {
      const { nativeEvent } = event;
      if (!gesture) return;
      if (nativeEvent instanceof KeyboardEvent) {
        event.preventDefault();
        if (gesture.kind === "schedule") {
          const next = stepPoint(gesture.point, nativeEvent.key, nativeEvent.shiftKey ? 4 : 1);
          if (next) refresh(next);
        } else pressArrow(nativeEvent);
      } else if (nativeEvent instanceof PointerEvent) refresh(lastPointer ?? pointOf(nativeEvent));
    },

    onDragEnd(event: DragEndEvent) {
      if (event.canceled) {
        cancel();
        return;
      }
      if (gesture && followsPointer(gesture) && lastPointer) refresh(lastPointer);
      finish();
    },

    /** Follows the pointer and the keys outside the grid. Returns how to stop. */
    listen() {
      const controller = new AbortController();
      const { signal } = controller;
      const track = (event: PointerEvent) => {
        if (!event.isPrimary) return;
        lastPointer = pointOf(event);
        if (event.type === "pointerdown") pressPoint = lastPointer;
      };
      for (const type of ["pointerdown", "pointermove", "pointerup"] as const)
        window.addEventListener(type, track, { capture: true, signal });
      window.addEventListener(
        "pointermove",
        (event) => {
          if (gesture && followsPointer(gesture, event.pointerId)) refresh(pointOf(event));
        },
        { signal },
      );
      window.addEventListener(
        "pointerup",
        (event) => {
          if (!gesture || !("pointerId" in gesture) || gesture.pointerId !== event.pointerId)
            return;
          refresh(pointOf(event));
          finish();
        },
        { signal },
      );
      window.addEventListener(
        "keydown",
        (event) => {
          if (event.key === "Escape") cancel();
        },
        { signal },
      );
      window.addEventListener(
        "keyup",
        (event) => {
          if (event.key === "Shift" && gesture?.kind === "place" && gesture.shiftHeld) finish();
        },
        { signal },
      );
      window.addEventListener("scroll", () => refresh(), { capture: true, signal });
      for (const type of ["pointercancel", "resize", "blur"] as const)
        window.addEventListener(type, cancel, { signal });
      return () => {
        controller.abort();
        autoscroll.stop();
      };
    },
  };
}

/** Another write or a reload replaced the held activity or reservation. */
function isStale(gesture: Gesture, { range }: GestureSources) {
  const [held, rows] =
    "reservation" in gesture
      ? [gesture.reservation, range.reservations]
      : "activity" in gesture
        ? [gesture.activity, range.activities]
        : [null, []];
  if (!held) return false;
  return !rows.some((row) => row.id === held.id && row.revision === held.revision);
}

/** Selections and resizes hold their own pointer; library drags follow the primary one. */
function followsPointer(gesture: Gesture, pointerId?: number) {
  if (gesture.kind === "place") return false;
  if (gesture.kind === "schedule") return !gesture.keyboard;
  return !("pointerId" in gesture) || pointerId === undefined || gesture.pointerId === pointerId;
}

function pointOf({ clientX, clientY }: { clientX: number; clientY: number }): Point {
  return { x: clientX, y: clientY };
}

function cornerOf(element: Element | null | undefined): Point {
  const rect = element?.getBoundingClientRect();
  return { x: (rect?.left ?? 0) + 10, y: (rect?.top ?? 0) + 4 };
}
