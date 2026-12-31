import { expect, type Locator, type Page } from "@playwright/test";

type Point = { x: number; y: number };
const hourHeight = 48;

/** Opens three days of the schedule, with the given hour at the top of the grid. */
export async function openSchedule(page: Page, date = "2026-11-30", hour = 6) {
  await page.goto(`/workout?date=${date}&days=3`);
  const scroller = page.locator("[data-schedule-scroller]");
  await expect(scroller).toHaveAttribute("data-positioned", "true");
  await scroller.evaluate((node, top) => {
    node.scrollTop = top;
  }, hour * hourHeight);
}

/** Center of a day column at a minute of the day. */
export async function point(page: Page, date: string, minute: number): Promise<Point> {
  return page.locator(`[data-schedule-day="${date}"]`).evaluate((node, minute) => {
    const rect = node.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + (rect.height * minute) / 1440 };
  }, minute);
}

export async function centerOf(locator: Locator): Promise<Point> {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Presses, starts the drag, and stays over the destination. */
export async function hold(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 8, from.y, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
}

export async function drag(page: Page, from: Point, to: Point) {
  await hold(page, from, to);
  await page.mouse.up();
}

export const activityCard = (page: Page, id: string) =>
  page.locator(`[data-schedule-activity="${id}"]`);
export const previewCard = (page: Page) => page.locator("[data-schedule-preview]");

export async function openGroup(page: Page, name: string) {
  const group = page.getByRole("button", { name, exact: true });
  if ((await group.getAttribute("aria-expanded")) !== "true") await group.click();
}

/** A finger on the screen. It needs a page with `hasTouch`. */
export async function touch(page: Page) {
  const session = await page.context().newCDPSession(page);
  let at: Point = { x: 0, y: 0 };
  const send = (type: "touchStart" | "touchMove" | "touchEnd") =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: at.x, y: at.y }],
    });
  const slide = async (to: Point, steps: number) => {
    const from = at;
    for (let step = 1; step <= steps; step++) {
      at = {
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      };
      await send("touchMove");
      await page.waitForTimeout(16);
    }
  };
  return {
    /** Presses longer than the 250 ms that start a drag. */
    async hold(point: Point) {
      at = point;
      await send("touchStart");
      await page.waitForTimeout(400);
    },
    move: (to: Point) => slide(to, 12),
    lift: () => send("touchEnd"),
    /** Moves at once, as a person who scrolls. */
    async swipe(from: Point, to: Point) {
      at = from;
      await send("touchStart");
      await slide(to, 8);
      await send("touchEnd");
    },
  };
}
