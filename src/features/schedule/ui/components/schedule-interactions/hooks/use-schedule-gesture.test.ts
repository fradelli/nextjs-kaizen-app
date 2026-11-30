import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DragEndEvent, DragMoveEvent, DragStartEvent } from "@dnd-kit/react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  act,
  cleanup,
  fireEvent,
  renderHook,
} from "../../../../../../../tests/support/render-localized";
import type { ScheduleRange } from "../../../../application/schedule-range";
import type {
  ScheduleActivity,
  ScheduleTodo,
} from "../../schedule-workspace/schedule-workspace.types";
import { createSchedulePreview, dayMinute } from "../schedule-interactions.utils";
import { useScheduleGesture } from "./use-schedule-gesture";

// Two 100 px columns, one pixel per minute, below a 10 px header.
const first = dayMinute("2026-11-30");
const second = dayMinute("2026-12-01");
const activity: ScheduleActivity = {
  id: "parent",
  title: "Work",
  revision: 4,
  startsAt: "2026-11-30T12:00:00.000Z",
  endsAt: "2026-11-30T15:00:00.000Z",
  scheduledDate: null,
  parentActivityId: null,
  tagId: null,
  colorKey: null,
  linkedCount: 0,
};
const todo: ScheduleTodo = {
  id: "task",
  listId: "list",
  title: "Review",
  revision: 7,
  estimatedMinutes: null,
  completedAt: null,
};
const range: ScheduleRange = { activities: [activity], reservations: [] };

function box(node: HTMLElement, left: number, top: number, right: number, bottom: number) {
  const rect = { left, top, right, bottom, width: right - left, height: bottom - top };
  node.getBoundingClientRect = () => ({ ...rect, x: left, y: top, toJSON: () => rect });
}
function grid() {
  document.body.innerHTML = `
    <div data-schedule-scroller>
      <div data-schedule-header></div>
      <div data-schedule-day="2026-11-30"><div data-schedule-slot="parent" data-start="540" data-end="720" data-left="0" data-right="0.6"></div></div>
      <div data-schedule-day="2026-12-01"></div>
    </div>
    <div data-schedule-group="other"></div>`;
  const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  box(find("[data-schedule-scroller]"), 0, 0, 200, 1440);
  box(find("[data-schedule-header]"), 0, 0, 200, 10);
  box(find('[data-schedule-day="2026-11-30"]'), 0, 0, 100, 1440);
  box(find('[data-schedule-day="2026-12-01"]'), 100, 0, 200, 1440);
  box(find("[data-schedule-group]"), 300, 0, 400, 40);
  find("[data-schedule-scroller]").scrollBy = vi.fn();
}
function setup(initial: ScheduleRange = range) {
  const store = createSchedulePreview();
  const propose = vi.fn();
  const view = renderHook(
    (props: { range: ScheduleRange; disabled: boolean }) =>
      useScheduleGesture(props.range, props.disabled, store, propose),
    { initialProps: { range: initial, disabled: false } },
  );
  return { store, propose, ...view };
}
function pointer(type: string, x: number, y: number) {
  return new PointerEvent(type, {
    clientX: x,
    clientY: y,
    pointerId: 1,
    isPrimary: true,
    bubbles: true,
  });
}
const press = (x: number, y: number, button = 0) =>
  ({
    clientX: x,
    clientY: y,
    button,
    isPrimary: true,
    pointerId: 1,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  }) as unknown as ReactPointerEvent;
const start = (data: object, activator: Event) =>
  ({
    operation: {
      source: { data, element: document.querySelector("[data-schedule-group]") },
      activatorEvent: activator,
    },
  }) as unknown as DragStartEvent;
const move = (nativeEvent: Event) =>
  ({ nativeEvent, preventDefault: vi.fn() }) as unknown as DragMoveEvent;
const end = (canceled: boolean) => ({ canceled }) as unknown as DragEndEvent;

beforeEach(() => {
  grid();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("period selection and resize", () => {
  it("selects one interval across days, in either direction", () => {
    const { result, store, propose } = setup();
    act(() => result.current.beginPointer(press(150, 720)));
    act(() => void window.dispatchEvent(pointer("pointermove", 50, 1260)));
    expect(store.get()).toMatchObject({ kind: "create", start: first + 1260, end: second + 720 });
    expect(propose).not.toHaveBeenCalled();
    act(() => void window.dispatchEvent(pointer("pointerup", 50, 1260)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ start: first + 1260, end: second + 720 }),
    );
    expect(store.get()).toBeNull();
  });

  it("keeps the start while resizing and ignores an unchanged end", () => {
    const { result, propose } = setup();
    act(() => result.current.beginPointer(press(50, 720), activity));
    act(() => void window.dispatchEvent(pointer("pointerup", 50, 720)));
    expect(propose).not.toHaveBeenCalled();
    act(() => result.current.beginPointer(press(50, 720), activity));
    act(() => void window.dispatchEvent(pointer("pointerup", 50, 785)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "resize", start: first + 540, end: first + 780 }),
    );
  });

  it("keeps the end while resizing from the start", () => {
    const { result, propose } = setup();
    act(() => result.current.beginPointer(press(50, 540), activity, "start"));
    act(() => void window.dispatchEvent(pointer("pointerup", 50, 480)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "resize", start: first + 480, end: first + 720 }),
    );
  });

  it.each([
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["pointercancel", () => window.dispatchEvent(pointer("pointercancel", 50, 600))],
    ["a window resize", () => window.dispatchEvent(new Event("resize"))],
  ])("discards the gesture on %s", (_, interrupt) => {
    const { result, store, propose } = setup();
    act(() => result.current.beginPointer(press(50, 600)));
    expect(store.get()).not.toBeNull();
    act(() => void interrupt());
    act(() => void window.dispatchEvent(pointer("pointerup", 50, 700)));
    expect(store.get()).toBeNull();
    expect(propose).not.toHaveBeenCalled();
  });

  it("does not start under the header, with another button, or while a write is pending", () => {
    const { result, store, rerender } = setup();
    act(() => result.current.beginPointer(press(50, 5)));
    act(() => result.current.beginPointer(press(50, 600, 2)));
    rerender({ range, disabled: true });
    act(() => result.current.beginPointer(press(50, 600)));
    expect(store.get()).toBeNull();
  });

  it("scrolls near the lower edge only while a selection is active", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const { result } = setup();
    const scroller = document.querySelector<HTMLElement>("[data-schedule-scroller]")!;
    act(() => void vi.advanceTimersByTime(100));
    expect(scroller.scrollBy).not.toHaveBeenCalled();
    act(() => result.current.beginPointer(press(50, 1430)));
    act(() => void vi.advanceTimersByTime(40));
    expect(scroller.scrollBy).toHaveBeenCalledWith(0, 8);
    act(() => result.current.cancel());
    const calls = vi.mocked(scroller.scrollBy).mock.calls.length;
    act(() => void vi.advanceTimersByTime(100));
    expect(scroller.scrollBy).toHaveBeenCalledTimes(calls);
  });
});

describe("drag of activities and tasks", () => {
  it("preserves the duration and the held point", () => {
    const { result, propose } = setup();
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 150, 660))));
    act(() => result.current.onDragEnd(end(false)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move", start: second + 600, end: second + 780 }),
    );
  });

  it("drops where the pointer is released, even without a move event there", () => {
    const { result, propose } = setup();
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 60, 630))));
    act(() => void window.dispatchEvent(pointer("pointerup", 150, 660)));
    expect(propose).not.toHaveBeenCalled();
    act(() => result.current.onDragEnd(end(false)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move", start: second + 600, end: second + 780 }),
    );
  });

  it("uses the release point when the drag starts after the release", () => {
    const { result, propose } = setup();
    act(() => void window.dispatchEvent(pointer("pointerup", 150, 660)));
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 60, 630))));
    act(() => result.current.onDragEnd(end(false)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move", start: second + 600, end: second + 780 }),
    );
  });

  it("holds the pressed point when the first move is already far from it", () => {
    const { result, propose } = setup();
    act(() => void window.dispatchEvent(pointer("pointerdown", 50, 600)));
    act(() => void window.dispatchEvent(pointer("pointermove", 120, 640)));
    act(() => result.current.onDragStart(start({ activity }, pointer("pointermove", 120, 640))));
    act(() => void window.dispatchEvent(pointer("pointerup", 150, 660)));
    act(() => result.current.onDragEnd(end(false)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move", start: second + 600, end: second + 780 }),
    );
  });

  it("goes inside on the body of a block and beside it on the side strip", () => {
    const daily: ScheduleActivity = {
      ...activity,
      id: "daily",
      startsAt: "2026-12-01T12:00:00.000Z",
      endsAt: "2026-12-01T12:30:00.000Z",
    };
    const { result, store } = setup({ activities: [activity, daily], reservations: [] });
    act(() =>
      result.current.onDragStart(start({ activity: daily }, pointer("pointerdown", 150, 540))),
    );
    // The block spans 0 to 60 px; its strip starts at 42 px.
    act(() => result.current.onDragMove(move(pointer("pointermove", 30, 600))));
    expect(store.get()).toMatchObject({ kind: "move", parent: { id: "parent" } });
    act(() => result.current.onDragMove(move(pointer("pointermove", 50, 600))));
    expect(store.get()).toMatchObject({ kind: "move", start: first + 600 });
    expect(store.get()!.parent).toBeUndefined();
    act(() => result.current.onDragMove(move(pointer("pointermove", 90, 600))));
    expect(store.get()!.parent).toBeUndefined();
  });

  it("suppresses the click that follows a drop, then restores it", () => {
    vi.useFakeTimers();
    const { result } = setup();
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    act(() => result.current.onDragEnd(end(false)));
    expect(result.current.suppressClick.current).toBe(true);
    act(() => void vi.advanceTimersByTime(200));
    expect(result.current.suppressClick.current).toBe(false);
  });

  it("proposes nothing for a canceled drag or a drop outside the grid", () => {
    const { result, propose, store } = setup();
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 150, 660))));
    act(() => result.current.onDragEnd(end(true)));
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 900, 660))));
    expect(store.get()).toBeNull();
    act(() => result.current.onDragEnd(end(false)));
    expect(propose).not.toHaveBeenCalled();
  });

  it("cancels when the held activity changes", () => {
    const { result, rerender, store } = setup();
    act(() => result.current.onDragStart(start({ activity }, pointer("pointerdown", 50, 600))));
    expect(store.get()).not.toBeNull();
    rerender({ range: { ...range, activities: [{ ...activity, revision: 5 }] }, disabled: false });
    act(() => void window.dispatchEvent(new Event("scroll")));
    expect(store.get()).toBeNull();
  });

  it("reserves in the block under the pointer, or in a free time", () => {
    const { result, store } = setup();
    act(() => result.current.onDragStart(start({ todo }, pointer("pointerdown", 310, 100))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 50, 705))));
    expect(store.get()).toMatchObject({
      kind: "reserve",
      parent: { id: "parent" },
      start: first + 705,
      end: first + 720,
    });
    act(() => result.current.onDragMove(move(pointer("pointermove", 90, 705))));
    expect(store.get()!.parent).toBeUndefined();
    act(() => result.current.onDragMove(move(pointer("pointermove", 150, 705))));
    expect(store.get()).toMatchObject({ kind: "reserve", end: second + 735 });
    expect(store.get()!.parent).toBeUndefined();
  });

  it("moves a task to the group under the pointer", () => {
    const { result, propose } = setup();
    act(() => result.current.onDragStart(start({ todo }, pointer("pointerdown", 310, 100))));
    act(() => result.current.onDragMove(move(pointer("pointermove", 350, 20))));
    act(() => result.current.onDragEnd(end(false)));
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "group", listId: "other", todo }),
    );
  });

  it("moves by keyboard in steps of 15 minutes, one hour, and one day", () => {
    const { result, store } = setup();
    box(document.querySelector<HTMLElement>("[data-schedule-group]")!, 40, 536, 100, 600);
    const key = (name: string, shiftKey = false) =>
      act(() =>
        result.current.onDragMove(move(new KeyboardEvent("keydown", { key: name, shiftKey }))),
      );
    act(() =>
      result.current.onDragStart(start({ activity }, new KeyboardEvent("keydown", { key: " " }))),
    );
    key("ArrowDown");
    expect(store.get()).toMatchObject({ start: first + 555 });
    key("ArrowDown", true);
    expect(store.get()).toMatchObject({ start: first + 615 });
    key("ArrowRight");
    expect(store.get()).toMatchObject({ start: second + 615 });
    key("ArrowLeft");
    key("ArrowUp");
    expect(store.get()).toMatchObject({ start: first + 600 });
  });

  it("brings a task held by keyboard from the list into the grid", () => {
    const { result, store } = setup();
    act(() =>
      result.current.onDragStart(start({ todo }, new KeyboardEvent("keydown", { key: " " }))),
    );
    act(() => result.current.onDragMove(move(new KeyboardEvent("keydown", { key: "ArrowDown" }))));
    expect(store.get()).toMatchObject({ kind: "reserve", start: first + 75 });
  });
});
