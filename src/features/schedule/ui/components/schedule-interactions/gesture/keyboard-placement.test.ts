import { expect, it } from "vitest";
import { stepInterval } from "./keyboard-placement";

const hour = { start: 600, end: 660 };
const step = (key: string, shiftKey = false, altKey = false, interval = hour) =>
  stepInterval(interval, { key, shiftKey, altKey });

it("moves with the arrows alone", () => {
  expect(step("ArrowDown")).toEqual({ start: 615, end: 675 });
  expect(step("ArrowUp")).toEqual({ start: 585, end: 645 });
  expect(step("ArrowRight")).toEqual({ start: 2040, end: 2100 });
  expect(step("ArrowLeft")).toEqual({ start: -840, end: -780 });
});

it("moves the end with Shift and the start with Alt and Shift, in the direction of the arrow", () => {
  expect(step("ArrowDown", true)).toEqual({ start: 600, end: 675 });
  expect(step("ArrowUp", true)).toEqual({ start: 600, end: 645 });
  expect(step("ArrowUp", true, true)).toEqual({ start: 585, end: 660 });
  expect(step("ArrowDown", true, true)).toEqual({ start: 615, end: 660 });
});

it("never crosses the edges, and changes no time with Shift and a horizontal arrow", () => {
  const quarter = { start: 600, end: 615 };
  expect(step("ArrowUp", true, false, quarter)).toEqual(quarter);
  expect(step("ArrowDown", true, true, quarter)).toEqual(quarter);
  expect(step("ArrowLeft", true)).toEqual(hour);
  expect(step("Home")).toEqual(hour);
});
