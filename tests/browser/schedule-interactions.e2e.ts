import { test, expect } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { scheduleBrowserDatabaseUrl } from "./schedule-browser-database";
import {
  activityCard,
  centerOf,
  drag,
  hold,
  openGroup,
  openSchedule,
  point,
  previewCard,
} from "./schedule-page";

const runtimeUrl = scheduleBrowserDatabaseUrl();
test.describe.configure({ mode: "serial" });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: runtimeUrl }) });
const workspaceId = process.env.SCHEDULE_BROWSER_WORKSPACE!;
let activityId: string, taskId: string, listId: string, otherListId: string;
test.beforeAll(async () => {
  await db.workspace.create({ data: { id: workspaceId } });
  const list = await db.todoList.create({
    data: { workspaceId, name: "Browser work", sortOrder: 0 },
  });
  listId = list.id;
  otherListId = (
    await db.todoList.create({ data: { workspaceId, name: "Browser study", sortOrder: 1 } })
  ).id;
  taskId = (await db.todo.create({ data: { workspaceId, listId, title: "Browser task" } })).id;
  await db.todoPlacementVersion.create({
    data: { workspaceId, todoId: taskId, listId, effectiveFrom: new Date("2026-11-01T00:00:00Z") },
  });
  activityId = (
    await db.agendaActivity.create({
      data: {
        workspaceId,
        title: "Browser activity",
        startsAt: new Date("2026-11-30T12:00:00Z"),
        endsAt: new Date("2026-11-30T13:30:00Z"),
      },
    })
  ).id;
});
test.afterAll(async () => {
  await db.$disconnect();
});
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
const instant = (date: string, time: string) => new Date(`${date}T${time}:00Z`);
const createActivity = (title: string, date: string, start: string, end: string) =>
  db.agendaActivity.create({
    data: { workspaceId, title, startsAt: instant(date, start), endsAt: instant(date, end) },
  });
const readActivity = (id: string) => db.agendaActivity.findUniqueOrThrow({ where: { id } });

test("movement and resize are saved on drop without a dialog; Escape does not write", async ({
  page,
}) => {
  await openSchedule(page);
  await drag(page, await point(page, "2026-11-30", 570), await point(page, "2026-12-01", 630));
  const activity = () => readActivity(activityId);
  await expect.poll(async () => (await activity()).revision).toBe(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  let row = await activity();
  expect(row.startsAt?.toISOString()).toBe("2026-12-01T13:00:00.000Z");
  expect(row.endsAt?.toISOString()).toBe("2026-12-01T14:30:00.000Z");
  await openSchedule(page);
  const handle = page.getByRole("button", {
    name: "Alterar término de Browser activity",
    exact: true,
  });
  await drag(page, await centerOf(handle), await point(page, "2026-12-01", 720));
  await expect.poll(async () => (await activity()).revision).toBe(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  row = await activity();
  expect(row.startsAt?.toISOString()).toBe("2026-12-01T13:00:00.000Z");
  expect(row.endsAt?.toISOString()).toBe("2026-12-01T15:00:00.000Z");
  const card = page
    .locator(`[data-schedule-activity="${activityId}"]`)
    .getByRole("button", { name: /10:00 Browser activity/ });
  await card.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("Arraste iniciado.", { exact: true })).toBeAttached();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await readActivity(activityId)).revision).toBe(row.revision);
});

test("task drop, shared completion and group transfer preserve identity after reload", async ({
  page,
}) => {
  await openSchedule(page);
  await page.getByRole("button", { name: "Tarefas", exact: true }).click();
  await openGroup(page, "Browser work");
  const task = page
    .locator(`[data-schedule-group="${listId}"]`)
    .getByRole("button", { name: "Browser task", exact: true });
  await expect(task).toBeVisible();
  await drag(page, await centerOf(task), await point(page, "2026-12-01", 705));
  await expect
    .poll(() => db.todoReservation.count({ where: { workspaceId, todoId: taskId } }))
    .toBe(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const reservation = await db.todoReservation.findFirstOrThrow({
    where: { workspaceId, todoId: taskId, removedAt: null },
  });
  expect(reservation.parentActivityId).toBe(activityId);
  expect(reservation.endsAt.toISOString()).toBe("2026-12-01T15:00:00.000Z");
  await page.getByRole("checkbox", { name: "Concluir Browser task", exact: true }).last().click();
  await expect(
    page.getByRole("checkbox", { name: "Concluir Browser task", exact: true }).first(),
  ).toBeChecked();
  await expect
    .poll(async () => !!(await db.todo.findUniqueOrThrow({ where: { id: taskId } })).completedAt)
    .toBe(true);
  const source = await task.boundingBox(),
    target = await page.locator(`[data-schedule-group="${otherListId}"]`).boundingBox();
  await drag(
    page,
    { x: source!.x + source!.width / 2, y: source!.y + source!.height / 2 },
    { x: target!.x + 20, y: target!.y + 10 },
  );
  await expect
    .poll(async () => (await db.todo.findUniqueOrThrow({ where: { id: taskId } })).listId)
    .toBe(otherListId);
  await openSchedule(page);
  expect((await db.todo.findUniqueOrThrow({ where: { id: taskId } })).listId).toBe(otherListId);
  expect(await db.todo.count({ where: { workspaceId } })).toBe(1);
  expect(
    (await db.todoReservation.findUniqueOrThrow({ where: { id: reservation.id } })).todoId,
  ).toBe(taskId);
});

test("multiday selection creates one persisted activity", async ({ page }) => {
  await openSchedule(page);
  await drag(page, await point(page, "2026-11-30", 780), await point(page, "2026-12-01", 840));
  await expect(page.getByRole("textbox", { name: "Título", exact: true })).toBeVisible();
  await expect(page.getByLabel("Data inicial", { exact: true })).toHaveValue("2026-11-30");
  await expect(page.getByLabel("Data final", { exact: true })).toHaveValue("2026-12-01");
  await page.getByRole("textbox", { name: "Título", exact: true }).fill("Browser multiday");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect
    .poll(() => db.agendaActivity.count({ where: { workspaceId, title: "Browser multiday" } }))
    .toBe(1);
  await openSchedule(page);
  const record = await db.agendaActivity.findFirstOrThrow({
    where: { workspaceId, title: "Browser multiday" },
  });
  await expect(activityCard(page, record.id)).toHaveCount(2);
});

test("a new selection replaces the period of an open editor", async ({ page }) => {
  await openSchedule(page);
  await drag(page, await point(page, "2026-12-02", 780), await point(page, "2026-12-02", 840));
  await expect(page.getByLabel("Data inicial", { exact: true })).toHaveValue("2026-12-02");
  await drag(page, await point(page, "2026-11-30", 480), await point(page, "2026-11-30", 540));
  await expect(page.getByLabel("Data inicial", { exact: true })).toHaveValue("2026-11-30");
  await expect(page.getByLabel("Data final", { exact: true })).toHaveValue("2026-11-30");
});

test("the end can be dragged while the editor is open, and the editor shows the new time", async ({
  page,
}) => {
  const { id } = await createActivity("Browser open", "2026-12-02", "18:00", "19:00");
  await openSchedule(page);
  await activityCard(page, id).getByRole("button").first().click();
  await expect(page.getByRole("combobox", { name: "Fim", exact: true })).toContainText("16:00");
  const handle = page.getByRole("button", {
    name: "Alterar término de Browser open",
    exact: true,
  });
  await handle.hover();
  await expect(handle).toHaveCSS("cursor", "ns-resize");
  await drag(page, await centerOf(handle), await point(page, "2026-12-02", 1020));
  await expect
    .poll(async () => (await readActivity(id)).endsAt)
    .toEqual(new Date("2026-12-02T20:00:00Z"));
  await expect(page.getByRole("combobox", { name: "Fim", exact: true })).toContainText("17:00");
});

test("the start can be dragged and the end does not change", async ({ page }) => {
  const { id } = await createActivity("Browser start", "2026-12-02", "21:00", "22:00");
  await openSchedule(page, "2026-11-30", 14);
  const handle = page.getByRole("button", { name: "Alterar início de Browser start", exact: true });
  await drag(page, await centerOf(handle), await point(page, "2026-12-02", 1050));
  await expect
    .poll(async () => (await readActivity(id)).startsAt)
    .toEqual(new Date("2026-12-02T20:30:00Z"));
  expect((await readActivity(id)).endsAt).toEqual(new Date("2026-12-02T22:00:00Z"));
  await db.agendaActivity.update({ where: { id }, data: { removedAt: new Date() } });
});

test("the preview shows the final place, beside or inside, before the drop", async ({ page }) => {
  const at = (time: string) => instant("2026-12-03", time);
  const create = (title: string, start: string, end: string) =>
    createActivity(title, "2026-12-03", start, end);
  const block = await create("Preview block", "12:00", "15:00");
  const moved = await create("Preview moved", "18:00", "19:00");
  const { id: todoId } = await db.todo.create({
    data: { workspaceId, listId: otherListId, title: "Preview task" },
  });
  await db.todoPlacementVersion.create({
    data: {
      workspaceId,
      todoId,
      listId: otherListId,
      effectiveFrom: new Date("2026-11-01T00:00:00Z"),
    },
  });
  await openSchedule(page, "2026-12-03");
  const card = (id: string) => activityCard(page, id);
  const preview = previewCard(page);
  const wide = (await card(block.id).boundingBox())!.width;
  // The right part of the block keeps the activity beside it.
  const beside = await point(page, "2026-12-03", 630);
  const box = (await card(block.id).boundingBox())!;
  await hold(page, await point(page, "2026-12-03", 930), {
    x: box.x + box.width * 0.85,
    y: beside.y,
  });
  await expect(preview).toHaveText("10:00Preview moved");
  await expect
    .poll(async () => (await card(block.id).boundingBox())!.width)
    .toBeLessThan(wide * 0.6);
  const shown = (await preview.boundingBox())!;
  const left = (await card(block.id).boundingBox())!;
  expect(shown.x).toBeGreaterThanOrEqual(left.x + left.width);
  await page.screenshot({ path: "test-results/schedule-preview-beside.png" });
  await page.mouse.up();
  await expect.poll(async () => (await readActivity(moved.id)).startsAt).toEqual(at("13:00"));
  await expect(preview).toHaveCount(0);
  const saved = (await card(moved.id).boundingBox())!;
  expect(Math.abs(saved.x - shown.x)).toBeLessThan(2);
  expect(Math.abs(saved.y - shown.y)).toBeLessThan(2);
  expect(Math.abs(saved.width - shown.width)).toBeLessThan(2);

  await page.getByRole("button", { name: "Tarefas", exact: true }).click();
  await openGroup(page, "Browser study");
  const task = page.getByRole("button", { name: "Preview task", exact: true });
  const target = (await card(block.id).boundingBox())!;
  await hold(page, await centerOf(task), { x: target.x + target.width / 2, y: target.y + 24 });
  await expect(card(block.id).locator("[data-schedule-preview]")).toHaveText("Preview task");
  await page.screenshot({ path: "test-results/schedule-preview-inside.png" });
  await page.mouse.up();
  await expect
    .poll(() => db.todoReservation.count({ where: { todoId, parentActivityId: block.id } }))
    .toBe(1);
  await db.todo.update({ where: { id: todoId }, data: { archivedAt: new Date() } });
});

test("an activity enters a block, leaves it at the same time, and keeps its identity", async ({
  page,
}) => {
  const at = (time: string) => instant("2026-12-06", time);
  const create = (title: string, start: string, end: string) =>
    createActivity(title, "2026-12-06", start, end);
  const block = await create("Link block", "12:00", "15:00");
  const daily = await create("Link daily", "18:00", "18:30");
  const row = () => readActivity(daily.id);
  const openDay = () => openSchedule(page, "2026-12-06");
  const card = (id: string) => activityCard(page, id);
  await openDay();
  const box = (await card(block.id).boundingBox())!;
  const from = await point(page, "2026-12-06", 915);
  const to = await point(page, "2026-12-06", 615);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, to.y, { steps: 12 });
  await expect(card(block.id).locator("[data-schedule-preview]")).toHaveText("Link daily");
  await page.screenshot({ path: "test-results/schedule-link-inside.png" });
  await page.mouse.up();
  await expect.poll(async () => (await row()).parentActivityId).toBe(block.id);
  expect((await row()).startsAt).toEqual(at("13:00"));
  await openDay();
  await expect(card(block.id).locator(`[data-schedule-activity="${daily.id}"]`)).toHaveCount(1);

  const inner = (await card(daily.id).boundingBox())!;
  await page.mouse.move(inner.x + 40, inner.y + inner.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, inner.y + inner.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await row()).parentActivityId).toBeNull();
  expect((await row()).startsAt).toEqual(at("13:00"));
  expect(await db.agendaActivity.count({ where: { workspaceId, title: "Link daily" } })).toBe(1);
  await openDay();
  await expect(card(block.id).locator(`[data-schedule-activity="${daily.id}"]`)).toHaveCount(0);
  await expect(card(daily.id)).toHaveCount(1);
});

test("keyboard moves, extends, enters a block, leaves it, and Enter opens the editor", async ({
  page,
}) => {
  const at = (time: string) => instant("2026-12-09", time);
  const create = (title: string, start: string, end: string) =>
    createActivity(title, "2026-12-09", start, end);
  const block = await create("Keys block", "12:00", "16:00");
  const { id } = await create("Keys daily", "13:00", "13:30");
  const row = () => readActivity(id);
  await openSchedule(page, "2026-12-09");
  const card = page
    .locator(`[data-schedule-activity="${id}"]`)
    .getByRole("button", { name: /Keys daily$/ })
    .first();
  const pick = async () => {
    await card.focus();
    await page.keyboard.press("Space");
    await expect(page.getByText("Arraste iniciado.", { exact: true })).toBeAttached();
  };
  const preview = previewCard(page);
  await pick();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(preview).toContainText("10:00");
  await page.keyboard.press("Space");
  await expect
    .poll(async () => [(await row()).startsAt, (await row()).endsAt])
    .toEqual([at("13:00"), at("14:00")]);

  // Shift alone: shrink and grow the end, then save on release, with the focus kept on the card.
  await expect(preview).toHaveCount(0);
  await card.focus();
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await row()).endsAt).toEqual(at("13:30"));
  await expect(preview).toHaveCount(0);
  await expect(card).toBeFocused();
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await row()).endsAt).toEqual(at("14:00"));

  await expect(preview).toHaveCount(0);
  await pick();
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(
    page.locator(`[data-schedule-activity="${block.id}"] [data-schedule-preview]`),
  ).toHaveText("Keys daily");
  await page.keyboard.press("Space");
  await expect.poll(async () => (await row()).parentActivityId).toBe(block.id);

  await expect(preview).toHaveCount(0);
  await card.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => (await row()).parentActivityId).toBeNull();
  expect(await row()).toMatchObject({ startsAt: at("13:00"), endsAt: at("14:00") });

  await expect(preview).toHaveCount(0);
  await card.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(card).toBeFocused();
  for (const edge of await page.locator("[data-edge]").all())
    await expect(edge).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Título", exact: true })).toHaveValue(
    "Keys daily",
  );
});

test("moving a parent keeps or shifts its reservation as chosen", async ({ page }) => {
  const at = (time: string) => instant("2026-12-02", time);
  const parent = await createActivity("Browser parent", "2026-12-02", "12:00", "14:00");
  const placement = await db.todoPlacementVersion.findFirstOrThrow({
    where: { workspaceId, todoId: taskId },
    orderBy: { effectiveFrom: "desc" },
  });
  const child = await db.todoReservation.create({
    data: {
      workspaceId,
      todoId: taskId,
      placementVersionId: placement.id,
      parentActivityId: parent.id,
      startsAt: at("12:30"),
      endsAt: at("13:00"),
    },
  });
  const reservation = () => db.todoReservation.findUniqueOrThrow({ where: { id: child.id } });
  // Hold the card below its nested reservation: 10:30 to 11:30 moves the parent by one hour.
  await openSchedule(page);
  await drag(page, await point(page, "2026-12-02", 630), await point(page, "2026-12-02", 690));
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect((await readActivity(parent.id)).revision).toBe(0);
  await drag(page, await point(page, "2026-12-02", 630), await point(page, "2026-12-02", 690));
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await reservation()).startsAt).toEqual(at("12:30"));
  expect((await reservation()).parentActivityId).toBe(parent.id);
  await openSchedule(page);
  await drag(page, await point(page, "2026-12-02", 690), await point(page, "2026-12-02", 750));
  await page.getByRole("dialog").getByRole("combobox").click();
  await page.getByRole("option", { name: "Reajustar horários", exact: true }).click();
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await reservation()).startsAt).toEqual(at("13:30"));
  await db.todoReservation.update({ where: { id: child.id }, data: { removedAt: new Date() } });
});

test("a fast drag drops where the pointer is released", async ({ page }) => {
  const { id } = await createActivity("Browser fast", "2026-12-02", "21:00", "22:30");
  await openSchedule(page, "2026-11-30", 14);
  const from = await point(page, "2026-12-02", 1140);
  const to = await point(page, "2026-11-30", 1260);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 2 });
  await page.mouse.up();
  await expect
    .poll(async () => (await readActivity(id)).startsAt)
    .toEqual(new Date("2026-11-30T23:00:00Z"));
});

test("mobile tap on a free time opens the editor", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "pt-BR",
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3113/workout?date=2026-11-30&days=3");
  await expect(page.locator("[data-schedule-scroller]")).toHaveAttribute("data-positioned", "true");
  await page.locator("[data-schedule-scroller]").evaluate((node) => {
    node.scrollTop = 6 * 44;
  });
  const free = await point(page, "2026-11-30", 485);
  await page.touchscreen.tap(free.x, free.y);
  await expect(page.getByLabel("Data inicial", { exact: true })).toHaveValue("2026-11-30");
  await context.close();
});

test("mobile touch form schedules a task without dragging across the modal", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "pt-BR",
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3113/workout?date=2026-11-30&days=3");
  await page.getByRole("button", { name: "Tarefas", exact: true }).tap();
  const group = page.getByRole("button", { name: "Browser study", exact: true });
  if ((await group.getAttribute("aria-expanded")) !== "true") await group.tap();
  await page.getByRole("button", { name: "Browser task", exact: true }).tap();
  await page.getByRole("button", { name: "Agendar ou mover", exact: true }).tap();
  await expect(page.getByRole("combobox", { name: "Bloco de destino", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Salvar", exact: true }).tap();
  await expect
    .poll(() =>
      db.todoReservation.count({ where: { workspaceId, todoId: taskId, removedAt: null } }),
    )
    .toBe(2);
  expect(await db.todo.count({ where: { workspaceId, archivedAt: null } })).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: "test-results/schedule-mobile.png", fullPage: true });
  await context.close();
});

test("one reservation moves and resizes alone, inside its block or out of it, and waits offline", async ({
  page,
}) => {
  const date = "2026-12-03";
  const at = (day: string, time: string) => instant(day, time).toISOString();
  const block = await createActivity("Browser reservations", date, "12:00", "15:00");
  const placement = await db.todoPlacementVersion.findFirstOrThrow({
    where: { workspaceId, todoId: taskId },
    orderBy: { effectiveFrom: "desc" },
  });
  const reserve = (start: string, end: string) =>
    db.todoReservation.create({
      data: {
        workspaceId,
        todoId: taskId,
        placementVersionId: placement.id,
        parentActivityId: block.id,
        startsAt: instant(date, start),
        endsAt: instant(date, end),
      },
    });
  const held = await reserve("12:00", "12:30");
  const sibling = await reserve("13:00", "13:30");
  const read = (id: string) => db.todoReservation.findUniqueOrThrow({ where: { id } });
  const card = page.locator(`[data-schedule-reservation="${held.id}"]`);
  await openSchedule(page, date);

  // Held at 09:15, dropping at 11:15 starts the task at 11:00, still inside its block.
  const held915 = await centerOf(card);
  await drag(page, held915, { x: held915.x, y: (await point(page, date, 675)).y });
  await expect.poll(async () => (await read(held.id)).revision).toBe(1);
  expect(await read(held.id)).toMatchObject({ todoId: taskId, parentActivityId: block.id });
  expect((await read(held.id)).startsAt.toISOString()).toBe(at(date, "14:00"));
  expect((await read(held.id)).endsAt.toISOString()).toBe(at(date, "14:30"));
  const parent = await readActivity(block.id);
  expect(parent.startsAt?.toISOString()).toBe(at(date, "12:00"));
  expect(parent.endsAt?.toISOString()).toBe(at(date, "15:00"));
  expect(await read(sibling.id)).toEqual(sibling);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openSchedule(page, date);

  await drag(
    page,
    await centerOf(card.getByRole("button", { name: "Alterar término de Browser task" })),
    await point(page, date, 720),
  );
  await expect.poll(async () => (await read(held.id)).revision).toBe(2);
  expect((await read(held.id)).endsAt.toISOString()).toBe(at(date, "15:00"));
  await openSchedule(page, date);

  // Held at 11:30, dropping at 15:00 of the next day starts it at 14:30, on its own.
  await drag(page, await centerOf(card), await point(page, "2026-12-04", 900));
  await expect.poll(async () => (await read(held.id)).revision).toBe(3);
  expect(await read(held.id)).toMatchObject({ parentActivityId: null, todoId: taskId });
  expect((await read(held.id)).startsAt.toISOString()).toBe(at("2026-12-04", "17:30"));
  expect(await read(sibling.id)).toEqual(sibling);
  await openSchedule(page, date);
  await expect(page.locator('[data-schedule-day="2026-12-04"]').locator(card)).toBeVisible();

  await page.context().setOffline(true);
  await drag(page, await centerOf(card), await point(page, "2026-12-04", 1020));
  await card.click();
  await expect(page.getByText(/Sem internet/)).toBeVisible();
  await page.getByRole("combobox", { name: "Início", exact: true }).click();
  await page.getByRole("option", { name: "15:00", exact: true }).click();
  const save = page.getByRole("button", { name: "Salvar", exact: true });
  await expect(save).toBeDisabled();
  expect((await read(held.id)).revision).toBe(3);
  await page.context().setOffline(false);
  await expect(page.getByRole("combobox", { name: "Início", exact: true })).toContainText("15:00");
  await save.click();
  await expect.poll(async () => (await read(held.id)).revision).toBe(4);
  expect((await read(held.id)).startsAt.toISOString()).toBe(at("2026-12-04", "18:00"));
  expect((await read(held.id)).endsAt.toISOString()).toBe(at("2026-12-04", "18:30"));
});
