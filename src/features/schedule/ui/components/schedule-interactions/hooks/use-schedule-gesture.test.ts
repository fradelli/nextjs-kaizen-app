import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DragEndEvent, DragMoveEvent, DragStartEvent } from "@dnd-kit/react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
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

  describe("by keyboard", () => {
    function hold(held: ScheduleActivity, activities: ScheduleActivity[]) {
      const view = setup({ activities, reservations: [] });
      act(() =>
        view.result.current.onDragStart(
          start({ activity: held }, new KeyboardEvent("keydown", { key: " " })),
        ),
      );
      const key = (name: string, shiftKey = false, altKey = false) =>
        act(() =>
          view.result.current.onDragMove(
            move(new KeyboardEvent("keydown", { key: name, shiftKey, altKey })),
          ),
        );
      return { ...view, key };
    }
    const daily: ScheduleActivity = {
      ...activity,
      id: "daily",
      startsAt: "2026-11-30T13:00:00.000Z",
      endsAt: "2026-11-30T13:30:00.000Z",
    };

    it("moves by 15 minutes or one day, and never to a day that is not shown", () => {
      const { store, key } = hold(activity, [activity]);
      key("ArrowDown");
      expect(store.get()).toMatchObject({ start: first + 555, end: first + 735 });
      key("ArrowRight");
      expect(store.get()).toMatchObject({ start: second + 555 });
      key("ArrowRight");
      expect(store.get()).toMatchObject({ start: second + 555 });
      key("ArrowLeft");
      key("ArrowUp");
      expect(store.get()).toMatchObject({ kind: "move", start: first + 540, end: first + 720 });
    });

    it("moves one edge with Shift, in both directions, and saves together with a move", () => {
      const { result, store, key, propose } = hold(daily, [daily]);
      key("ArrowDown", true);
      expect(store.get()).toMatchObject({ start: first + 600, end: first + 645 });
      key("ArrowUp", true);
      key("ArrowUp", true);
      key("ArrowUp", true);
      expect(store.get()).toMatchObject({ start: first + 600, end: first + 615 });
      key("ArrowUp", true, true);
      expect(store.get()).toMatchObject({ start: first + 585, end: first + 615 });
      key("ArrowDown", true, true);
      key("ArrowDown", true, true);
      expect(store.get()).toMatchObject({ start: first + 600, end: first + 615 });
      key("ArrowDown", true);
      key("ArrowDown");
      act(() => result.current.onDragEnd(end(false)));
      expect(propose).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ kind: "move", start: first + 615, end: first + 645 }),
      );
    });

    it("needs no pick up with Shift, saves when it is released, and Escape cancels", () => {
      const { result, store, propose } = setup({ activities: [daily], reservations: [] });
      const press = (name: string, shiftKey = true) =>
        act(() =>
          result.current.pressKey(
            {
              key: name,
              shiftKey,
              altKey: false,
              preventDefault: vi.fn(),
            } as unknown as ReactKeyboardEvent,
            daily,
          ),
        );
      press("ArrowDown", false);
      press("a");
      expect(store.get()).toBeNull();
      press("ArrowDown");
      expect(store.get()).toMatchObject({ end: first + 645 });
      act(() => void fireEvent.keyDown(window, { key: "Escape" }));
      act(() => void fireEvent.keyUp(window, { key: "Shift" }));
      expect(propose).not.toHaveBeenCalled();
      press("ArrowDown");
      press("ArrowDown");
      act(() => void fireEvent.keyUp(window, { key: "Alt" }));
      expect(propose).not.toHaveBeenCalled();
      act(() => void fireEvent.keyUp(window, { key: "Shift" }));
      expect(propose).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ kind: "move", start: first + 600, end: first + 660 }),
      );
      expect(store.get()).toBeNull();
    });

    it("keeps the items of a block when its duration changes", () => {
      const block = { ...activity, linkedCount: 1 };
      const { store, key } = hold(block, [block]);
      key("ArrowDown", true);
      expect(store.get()).toMatchObject({ kind: "resize", start: first + 540, end: first + 735 });
    });

    it("enters the block on the chosen side, leaves it, and leaves it when it no longer fits", () => {
      const { store, key } = hold(daily, [activity, daily]);
      const column = document.querySelector('[data-schedule-day="2026-11-30"]')!;
      const own = document.createElement("div");
      own.dataset.scheduleActivity = "daily";
      box(own, 60, 600, 100, 630);
      column.append(own);
      box(column.querySelector<HTMLElement>("[data-schedule-slot]")!, 0, 540, 60, 720);
      key("ArrowRight", true);
      expect(store.get()!.parent).toBeUndefined();
      key("ArrowLeft", true);
      expect(store.get()).toMatchObject({ kind: "move", parent: { id: "parent" } });
      key("ArrowDown");
      expect(store.get()!.parent).toMatchObject({ id: "parent" });
      key("ArrowRight", true);
      expect(store.get()!.parent).toBeUndefined();
      key("ArrowLeft", true);
      for (let step = 0; step < 6; step++) key("ArrowDown");
      expect(store.get()!.parent).toBeUndefined();
    });

    it("starts inside the block of a linked activity", () => {
      const linked = { ...daily, parentActivityId: "parent" };
      const { store } = hold(linked, [activity, linked]);
      expect(store.get()).toMatchObject({ parent: { id: "parent" } });
    });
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
