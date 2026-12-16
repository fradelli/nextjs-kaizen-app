import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DragEndEvent, DragMoveEvent, DragStartEvent } from "@dnd-kit/react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { fireEvent } from "@testing-library/react";
import {
  activityFixture,
  mondayMinute as first,
  reservationFixture,
  todoFixture,
  tuesdayMinute as second,
} from "../../../../../../../tests/support/schedule-fixtures";
import type { ScheduleRange } from "../../../../application/schedule-range";
import type { TimedActivity } from "../../../schedule-intent";
import { createSchedulePreviewStore } from "../../../schedule-preview-store";
import { createScheduleGesture } from "./schedule-gesture";

// Two 100 px columns, one pixel per minute, below a 10 px header.
const block = activityFixture();
const todo = todoFixture();
/** 10:00 to 10:30 on Monday. */
const daily = activityFixture({
  id: "daily",
  startsAt: "2026-11-30T13:00:00.000Z",
  endsAt: "2026-11-30T13:30:00.000Z",
});
let stop = () => {};

function box(node: Element, left: number, top: number, right: number, bottom: number) {
  const rect = { left, top, right, bottom, width: right - left, height: bottom - top };
  node.getBoundingClientRect = () => ({ ...rect, x: left, y: top, toJSON: () => rect });
}
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
beforeEach(() => {
  document.body.innerHTML = `
    <div data-schedule-scroller>
      <div data-schedule-header></div>
      <div data-schedule-day="2026-11-30">
        <div data-schedule-slot="block" data-start="540" data-end="720" data-left="0" data-right="0.6"></div>
      </div>
      <div data-schedule-day="2026-12-01"></div>
    </div>
    <div data-schedule-group="other"></div>`;
  box(find("[data-schedule-scroller]"), 0, 0, 200, 1440);
  box(find("[data-schedule-header]"), 0, 0, 200, 10);
  box(find('[data-schedule-day="2026-11-30"]'), 0, 0, 100, 1440);
  box(find('[data-schedule-day="2026-12-01"]'), 100, 0, 200, 1440);
  box(find("[data-schedule-slot]"), 0, 540, 60, 720);
  box(find("[data-schedule-group]"), 300, 0, 400, 40);
  find("[data-schedule-scroller]").scrollBy = vi.fn();
});
afterEach(() => {
  stop();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function setup(...activities: TimedActivity[]) {
  const preview = createSchedulePreviewStore();
  const propose = vi.fn();
  const gesture = createScheduleGesture(preview);
  const sync = (
    range: ScheduleRange = {
      activities: activities.length ? activities : [block],
      reservations: [],
    },
    disabled = false,
  ) => gesture.sync({ range, disabled, newBlockTitle: () => "List", propose });
  sync();
  stop = gesture.listen();
  return { gesture, preview, propose, sync };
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
const send = (type: string, x: number, y: number) => window.dispatchEvent(pointer(type, x, y));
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
const start = (data: object, activatorEvent: Event) =>
  ({
    operation: { source: { data, element: find("[data-schedule-group]") }, activatorEvent },
  }) as unknown as DragStartEvent;
const move = (nativeEvent: Event) =>
  ({ nativeEvent, preventDefault: vi.fn() }) as unknown as DragMoveEvent;
const end = (canceled = false) => ({ canceled }) as unknown as DragEndEvent;
const key = (name: string, modifiers = {}) =>
  new KeyboardEvent("keydown", { key: name, ...modifiers });

describe("period selection and resize", () => {
  it("selects one interval across days, in either direction", () => {
    const { gesture, preview, propose } = setup();
    gesture.beginSelection(press(150, 720));
    send("pointermove", 50, 1260);
    expect(preview.get()).toMatchObject({ kind: "create", start: first + 1260, end: second + 720 });
    expect(propose).not.toHaveBeenCalled();
    send("pointerup", 50, 1260);
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ start: first + 1260, end: second + 720 }),
    );
    expect(preview.get()).toBeNull();
  });

  it.each([
    ["end", 785, { start: first + 540, end: first + 780 }],
    ["start", 480, { start: first + 480, end: first + 720 }],
  ] as const)("resizes the %s and keeps the other edge", (edge, y, interval) => {
    const { gesture, propose } = setup();
    gesture.beginResize(press(50, edge === "end" ? 720 : 540), block, edge);
    send("pointerup", 50, y);
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "resize", ...interval }),
    );
  });

  it("proposes nothing when the edge returns to its place", () => {
    const { gesture, propose } = setup();
    gesture.beginResize(press(50, 720), block, "end");
    send("pointermove", 50, 800);
    send("pointerup", 50, 720);
    expect(propose).not.toHaveBeenCalled();
  });

  it.each([
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["pointercancel", () => send("pointercancel", 50, 600)],
    ["a window resize", () => window.dispatchEvent(new Event("resize"))],
  ])("discards the gesture on %s", (_, interrupt) => {
    const { gesture, preview, propose } = setup();
    gesture.beginSelection(press(50, 600));
    expect(preview.get()).not.toBeNull();
    interrupt();
    send("pointerup", 50, 700);
    expect(preview.get()).toBeNull();
    expect(propose).not.toHaveBeenCalled();
  });

  it("does not start under the header, with another button, or while a write is pending", () => {
    const { gesture, preview, sync } = setup();
    gesture.beginSelection(press(50, 5));
    gesture.beginSelection(press(50, 600, 2));
    sync(undefined, true);
    gesture.beginSelection(press(50, 600));
    expect(preview.get()).toBeNull();
  });

  it("stops following the page when it is released", () => {
    const { gesture, preview } = setup();
    gesture.beginSelection(press(50, 600));
    stop();
    send("pointermove", 50, 900);
    expect(preview.get()).toMatchObject({ end: first + 615 });
  });

  it("scrolls near the lower edge only while a selection is active", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const { gesture } = setup();
    const scrollBy = vi.mocked(find("[data-schedule-scroller]").scrollBy);
    vi.advanceTimersByTime(100);
    expect(scrollBy).not.toHaveBeenCalled();
    gesture.beginSelection(press(50, 1430));
    vi.advanceTimersByTime(40);
    expect(scrollBy).toHaveBeenCalledWith(0, 8);
    fireEvent.keyDown(window, { key: "Escape" });
    const { length } = scrollBy.mock.calls;
    vi.advanceTimersByTime(100);
    expect(scrollBy).toHaveBeenCalledTimes(length);
  });
});

describe("drag by pointer", () => {
  const moved = expect.objectContaining({
    kind: "move",
    start: second + 600,
    end: second + 780,
  });

  it("preserves the duration and the held point", () => {
    const { gesture, propose } = setup();
    gesture.onDragStart(start({ activity: block }, pointer("pointerdown", 50, 600)));
    gesture.onDragMove(move(pointer("pointermove", 150, 660)));
    gesture.onDragEnd(end());
    expect(propose).toHaveBeenCalledExactlyOnceWith(moved);
  });

  it("drops where the pointer is released, even without a move event there", () => {
    const { gesture, propose } = setup();
    gesture.onDragStart(start({ activity: block }, pointer("pointerdown", 50, 600)));
    gesture.onDragMove(move(pointer("pointermove", 60, 630)));
    send("pointerup", 150, 660);
    expect(propose).not.toHaveBeenCalled();
    gesture.onDragEnd(end());
    expect(propose).toHaveBeenCalledExactlyOnceWith(moved);
  });

  it("holds the pressed point when the library starts late, after the release", () => {
    const { gesture, propose } = setup();
    send("pointerdown", 50, 600);
    send("pointermove", 120, 640);
    send("pointerup", 150, 660);
    gesture.onDragStart(start({ activity: block }, pointer("pointermove", 120, 640)));
    gesture.onDragMove(move(pointer("pointermove", 120, 640)));
    gesture.onDragEnd(end());
    expect(propose).toHaveBeenCalledExactlyOnceWith(moved);
  });

  it("goes inside on the body of a block and beside it on the side strip", () => {
    const outside = activityFixture({
      id: "daily",
      startsAt: "2026-12-01T12:00:00.000Z",
      endsAt: "2026-12-01T12:30:00.000Z",
    });
    const { gesture, preview } = setup(block, outside);
    gesture.onDragStart(start({ activity: outside }, pointer("pointerdown", 150, 540)));
    // The block spans 0 to 60 px; its strip starts at 42 px.
    gesture.onDragMove(move(pointer("pointermove", 30, 600)));
    expect(preview.get()).toMatchObject({ kind: "move", parent: { id: "block" } });
    gesture.onDragMove(move(pointer("pointermove", 50, 600)));
    expect(preview.get()).toMatchObject({ start: first + 600, parent: undefined });
    gesture.onDragMove(move(pointer("pointermove", 90, 600)));
    expect(preview.get()).toMatchObject({ parent: undefined });
  });

  it("suppresses the click that follows a drop, then restores it", () => {
    vi.useFakeTimers();
    const { gesture } = setup();
    gesture.onDragStart(start({ activity: block }, pointer("pointerdown", 50, 600)));
    gesture.onDragEnd(end());
    expect(gesture.suppressesClick()).toBe(true);
    vi.advanceTimersByTime(200);
    expect(gesture.suppressesClick()).toBe(false);
  });

  it("proposes nothing for a canceled drag, a drop outside the grid, or an unknown source", () => {
    const { gesture, preview, propose } = setup();
    gesture.onDragStart(start({ activity: block }, pointer("pointerdown", 50, 600)));
    gesture.onDragMove(move(pointer("pointermove", 150, 660)));
    gesture.onDragEnd(end(true));
    gesture.onDragStart(start({ activity: block }, pointer("pointerdown", 50, 600)));
    gesture.onDragMove(move(pointer("pointermove", 900, 660)));
    expect(preview.get()).toBeNull();
    gesture.onDragEnd(end());
    gesture.onDragStart(start({}, pointer("pointerdown", 50, 600)));
    gesture.onDragEnd(end());
    expect(propose).not.toHaveBeenCalled();
  });

  it("cancels when the held activity changes", () => {
    const { gesture, preview, sync } = setup();
    gesture.onDragStart(start({ activity: block }, pointer("pointerdown", 50, 600)));
    expect(preview.get()).not.toBeNull();
    sync({ activities: [{ ...block, revision: 5 }], reservations: [] });
    window.dispatchEvent(new Event("scroll"));
    expect(preview.get()).toBeNull();
  });

  it("schedules a task in the block under the pointer, or in a new one", () => {
    const { gesture, preview } = setup();
    gesture.onDragStart(start({ todo }, pointer("pointerdown", 310, 100)));
    gesture.onDragMove(move(pointer("pointermove", 50, 705)));
    expect(preview.get()).toMatchObject({
      kind: "reserve",
      parent: { id: "block" },
      start: first + 705,
      end: first + 720,
    });
    gesture.onDragMove(move(pointer("pointermove", 150, 705)));
    expect(preview.get()).toMatchObject({
      kind: "reserve",
      parent: undefined,
      newBlockTitle: "List",
      end: second + 735,
    });
  });

  it("moves a task to the group under the pointer", () => {
    const { gesture, propose } = setup();
    gesture.onDragStart(start({ todo }, pointer("pointerdown", 310, 100)));
    gesture.onDragMove(move(pointer("pointermove", 350, 20)));
    gesture.onDragEnd(end());
    expect(propose).toHaveBeenCalledExactlyOnceWith({ kind: "group", listId: "other", todo });
  });
});

describe("by keyboard", () => {
  function hold(held: TimedActivity, ...others: TimedActivity[]) {
    const view = setup(held, ...others);
    view.gesture.onDragStart(start({ activity: held }, key(" ")));
    const arrow = (name: string, modifiers = {}) =>
      view.gesture.onDragMove(move(key(name, modifiers)));
    return { ...view, arrow };
  }
  const shift = { shiftKey: true };

  it("moves, and never to a day that is not shown", () => {
    const { preview, arrow } = hold(block);
    arrow("ArrowDown");
    expect(preview.get()).toMatchObject({ start: first + 555, end: first + 735 });
    arrow("ArrowRight");
    arrow("ArrowRight");
    expect(preview.get()).toMatchObject({ kind: "move", start: second + 555 });
  });

  it("saves a move and a new duration together", () => {
    const { gesture, propose, arrow } = hold(daily);
    arrow("ArrowDown", shift);
    arrow("ArrowDown");
    gesture.onDragEnd(end());
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move", start: first + 615, end: first + 660 }),
    );
  });

  it("keeps the items of a block when its duration changes", () => {
    const { preview, arrow } = hold(activityFixture({ linkedCount: 1 }));
    arrow("ArrowDown", shift);
    expect(preview.get()).toMatchObject({ kind: "resize", start: first + 540, end: first + 735 });
  });

  it("enters the block on the chosen side, leaves it, and leaves it when it no longer fits", () => {
    const { preview, arrow } = hold(daily, block);
    const own = document.createElement("div");
    own.dataset.scheduleActivity = "daily";
    box(own, 60, 600, 100, 630);
    find('[data-schedule-day="2026-11-30"]').append(own);
    const parent = () => preview.get() as { parent?: { id: string } };
    arrow("ArrowRight", shift);
    expect(parent().parent).toBeUndefined();
    arrow("ArrowLeft", shift);
    expect(parent().parent).toMatchObject({ id: "block" });
    arrow("ArrowDown");
    expect(parent().parent).toMatchObject({ id: "block" });
    arrow("ArrowRight", shift);
    expect(parent().parent).toBeUndefined();
    arrow("ArrowLeft", shift);
    for (let step = 0; step < 6; step++) arrow("ArrowDown");
    expect(parent().parent).toBeUndefined();
  });

  it("starts inside the block of a linked activity", () => {
    const { preview } = hold({ ...daily, parentActivityId: "block" }, block);
    expect(preview.get()).toMatchObject({ parent: { id: "block" } });
  });

  it("needs no pick up with Shift, saves when it is released, and Escape cancels", () => {
    const { gesture, preview, propose } = setup(daily);
    const pressKey = (name: string, shiftKey = true) =>
      gesture.pressKey({ key: name, shiftKey, altKey: false, preventDefault: vi.fn() }, daily);
    pressKey("ArrowDown", false);
    pressKey("a");
    expect(preview.get()).toBeNull();
    pressKey("ArrowDown");
    expect(preview.get()).toMatchObject({ end: first + 645 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyUp(window, { key: "Shift" });
    expect(propose).not.toHaveBeenCalled();
    pressKey("ArrowDown");
    pressKey("ArrowDown");
    fireEvent.keyUp(window, { key: "Alt" });
    expect(propose).not.toHaveBeenCalled();
    fireEvent.keyUp(window, { key: "Shift" });
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move", start: first + 600, end: first + 660 }),
    );
    expect(preview.get()).toBeNull();
  });

  it("brings a task from the list into the grid, then moves it by steps", () => {
    const { gesture, preview } = setup();
    gesture.onDragStart(start({ todo }, key(" ")));
    gesture.onDragMove(move(key("ArrowDown")));
    expect(preview.get()).toMatchObject({ kind: "reserve", start: first + 75 });
    gesture.onDragMove(move(key("ArrowDown", shift)));
    expect(preview.get()).toMatchObject({ kind: "reserve", start: first + 135 });
  });
});

describe("one reservation", () => {
  /** 10:00 to 10:30 on Monday, inside the block. */
  const task = reservationFixture();
  function hold() {
    const view = setup();
    view.sync({ activities: [block], reservations: [task] });
    return view;
  }

  it("moves only the held task, with its duration, on its own or into the block under it", () => {
    const { gesture, preview, propose } = hold();
    gesture.onDragStart(start({ reservation: task }, pointer("pointerdown", 30, 600)));
    gesture.onDragMove(move(pointer("pointermove", 30, 645)));
    expect(preview.get()).toMatchObject({
      kind: "reservation",
      parent: { id: "block" },
      start: first + 645,
      end: first + 675,
    });
    gesture.onDragMove(move(pointer("pointermove", 150, 660)));
    gesture.onDragEnd(end());
    expect(propose).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: "reservation",
        reservation: task,
        parent: undefined,
        start: second + 660,
        end: second + 690,
      }),
    );
  });

  it("leaves the block on its side strip, and proposes nothing at its own place or on cancel", () => {
    const { gesture, preview, propose } = hold();
    gesture.onDragStart(start({ reservation: task }, pointer("pointerdown", 30, 600)));
    gesture.onDragMove(move(pointer("pointermove", 150, 660)));
    fireEvent.keyDown(window, { key: "Escape" });
    gesture.onDragEnd(end(true));
    expect(preview.get()).toBeNull();
    gesture.onDragStart(start({ reservation: task }, pointer("pointerdown", 30, 600)));
    gesture.onDragMove(move(pointer("pointermove", 50, 645)));
    expect(preview.get()).toMatchObject({ kind: "reservation", parent: undefined });
    gesture.onDragMove(move(pointer("pointermove", 30, 600)));
    gesture.onDragEnd(end());
    expect(propose).not.toHaveBeenCalled();
  });

  it("resizes either edge, and becomes independent beyond its block", () => {
    const { gesture, propose } = hold();
    gesture.beginReservationResize(press(30, 630), task, "end");
    send("pointerup", 30, 675);
    expect(propose).toHaveBeenLastCalledWith(
      expect.objectContaining({ start: first + 600, end: first + 675, parent: block }),
    );
    gesture.beginReservationResize(press(30, 600), task, "start");
    send("pointerup", 30, 525);
    expect(propose).toHaveBeenLastCalledWith(
      expect.objectContaining({ start: first + 525, end: first + 630, parent: undefined }),
    );
  });

  it("is not picked up by keyboard, and cancels when another write changes it", () => {
    const { gesture, preview, sync } = hold();
    gesture.onDragStart(start({ reservation: task }, key(" ")));
    expect(preview.get()).toBeNull();
    gesture.onDragStart(start({ reservation: task }, pointer("pointerdown", 30, 600)));
    expect(preview.get()).not.toBeNull();
    sync({ activities: [block], reservations: [{ ...task, revision: 1 }] });
    window.dispatchEvent(new Event("scroll"));
    expect(preview.get()).toBeNull();
  });
});
