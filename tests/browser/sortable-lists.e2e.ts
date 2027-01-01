import { expect, test, type Locator, type Page } from "@playwright/test";
import { centerOf, hold, touch } from "./schedule-page";
import { clearWorkouts, db, seedProgram, workspaceId, type SeededProgram } from "./workout-seed";

test.describe.configure({ mode: "default" });

let program: SeededProgram;
const names = ["Treino A", "Treino B", "Aquecimento A"];

test.beforeEach(async ({ page }) => {
  await clearWorkouts();
  // A saved order becomes a new version, so each test starts from its own program.
  // Sets take their number from their place, so their load tells which one is where.
  program = await seedProgram([10, 20, 30]);
  page.on("pageerror", (error) => {
    throw error;
  });
});
test.afterAll(async () => {
  await clearWorkouts();
  await db.$disconnect();
});

const rows = (page: Page, list: string) =>
  page.getByRole("list", { name: list, exact: true }).locator(":scope > li");
const workouts = (page: Page) => rows(page, "Treinos");
const exercises = (page: Page) => rows(page, "Exercícios");
const sets = (page: Page, exercise = "Exercício 1") => rows(page, `Séries de ${exercise}`);
const handle = (row: Locator) =>
  row.getByRole("button", { name: /^(Mover|Tipo ou posição)/ }).first();
const place = (page: Page, text: string) => page.getByRole("status").getByText(text);

const orderOf = (list: Locator) => list.evaluateAll((items) => items.map((item) => item.ariaLabel));
const loadsOf = (list: Locator) =>
  list.evaluateAll((items) =>
    items.map((item) => {
      const input = item.querySelector("input")!;
      return input.value || input.placeholder;
    }),
  );
/** Waits for the rows that make room, so a press lands where it was aimed. */
const still = (list: Locator) =>
  expect
    .poll(() => list.evaluateAll((items) => items.flatMap((item) => item.getAnimations()).length))
    .toBe(0);
const numbered = (...order: number[]) => order.map((number) => `Exercício ${number}`);

async function openProgram(page: Page) {
  await page.goto(`/programs/${program.planVersionId}`);
  await expect(workouts(page)).toHaveCount(3);
}

async function saveProgram(page: Page) {
  const save = page.getByRole("button", { name: "Salvar programa" });
  await save.click();
  await expect(page.getByText("Programa salvo.")).toBeVisible();
  await expect(save).toBeDisabled();
}

/** Starts the workout of the program and opens its edit. */
async function editRunningWorkout(page: Page) {
  await page.goto(`/programs/${program.planVersionId}?workout=${program.workoutId}`);
  await page.getByRole("button", { name: "Iniciar treino" }).click();
  await expect.poll(() => db.workoutRun.count({ where: { workspaceId } })).toBe(1);
  await page
    .locator("[data-workout-screen] header")
    .getByRole("button", { name: /^Mais ações/ })
    .click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await expect(handle(exercises(page).first())).toBeVisible();
}

async function saveWorkout(page: Page) {
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.getByRole("button", { name: "Somente neste treino" }).click();
  await expect(
    page.locator("[data-workout-screen] header").getByRole("button", { name: /^Mais ações/ }),
  ).toBeEnabled();
  await page.reload();
  await expect(exercises(page)).toHaveCount(6);
}

/** Just above the first row or just below the last one, or the middle of another. */
async function placeOf(row: Locator, at: "above" | "below") {
  const box = (await row.boundingBox())!;
  return { x: box.x + box.width / 2, y: at === "above" ? box.y + 2 : box.y + box.height - 2 };
}

test("mouse: a workout moves from any place of its card, keeps its place, and never opens", async ({
  page,
}) => {
  await openProgram(page);
  const url = page.url();
  // From the text of the last card, to the first place.
  await hold(
    page,
    await centerOf(workouts(page).nth(2)),
    await placeOf(workouts(page).first(), "above"),
  );
  const held = page.locator('li[data-held="pointer"]');
  await expect(held).toHaveCSS("border-top-style", "dashed");
  await expect(held).toHaveCSS("border-top-color", "rgb(244, 244, 245)");
  await expect(page.locator("[data-dnd-overlay]").getByText("Aquecimento A")).toBeVisible();
  await expect(place(page, "Aquecimento A, posição 1 de 3")).toBeAttached();
  await page.mouse.up();
  await expect(held).toHaveCount(0);
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[2], names[0], names[1]]);
  expect(page.url()).toBe(url);
  // From the handle, to the middle and to the last place.
  await hold(
    page,
    await centerOf(handle(workouts(page).first())),
    await placeOf(workouts(page).nth(1), "below"),
  );
  await page.mouse.up();
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[0], names[2], names[1]]);
  await hold(
    page,
    await centerOf(workouts(page).first()),
    await placeOf(workouts(page).nth(2), "below"),
  );
  await page.mouse.up();
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[2], names[1], names[0]]);
  expect(page.url()).toBe(url);
  await saveProgram(page);
  await page.reload();
  // The program keeps its warm-ups after its other workouts.
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[1], names[0], names[2]]);
  // A click still opens the workout.
  const card = await centerOf(workouts(page).nth(1));
  await page.mouse.click(card.x, card.y);
  await expect(page.getByRole("heading", { level: 1, name: "Treino A" })).toBeVisible();
});

test("mouse: Escape gives the workout its place back, and the pencil and the menu keep their press", async ({
  page,
}) => {
  await openProgram(page);
  const outside = await placeOf(workouts(page).nth(2), "below");
  await hold(page, await centerOf(workouts(page).first()), outside);
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[1], names[2], names[0]]);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator("[data-held]")).toHaveCount(0);
  await expect.poll(() => orderOf(workouts(page))).toEqual(names);
  await still(workouts(page));
  await expect(page.getByRole("button", { name: "Salvar programa" })).toBeDisabled();
  for (const control of [/^Renomear/, /^Mais ações/]) {
    await hold(
      page,
      await centerOf(workouts(page).first().getByRole("button", { name: control })),
      outside,
    );
    await expect(page.locator("[data-held]")).toHaveCount(0);
    await page.mouse.up();
  }
  expect(await orderOf(workouts(page))).toEqual(names);
});

test("keyboard: Space, the arrows, Escape, and Alt with the arrows move a workout", async ({
  page,
}) => {
  await openProgram(page);
  const grip = page.getByRole("button", { name: "Mover Treino A" });
  await grip.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-held]")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(page.locator('li[data-held="keyboard"]')).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(place(page, "Treino A, posição 2 de 3")).toBeAttached();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(place(page, "Treino A, posição 3 de 3")).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-held]")).toHaveCount(0);
  await expect.poll(() => orderOf(workouts(page))).toEqual(names);
  await expect(grip).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("[data-held]")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[1], names[0], names[2]]);
  await expect(page.locator("[data-held]")).toHaveCount(0);
  await expect(grip).toBeFocused();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[1], names[2], names[0]]);
  await expect(grip).toBeFocused();
  await expect(place(page, "Treino A, posição 3 de 3")).toBeAttached();
});

test("the menus move a workout, an exercise, and a set", async ({ page }) => {
  await openProgram(page);
  const choose = async (trigger: Locator, name: string) => {
    await trigger.click();
    await page.getByRole("menuitem", { name }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
  };
  const more = (row: Locator) => row.getByRole("button", { name: /^Mais ações/ });
  await more(workouts(page).first()).click();
  await expect(page.getByRole("menuitem", { name: "Mover para cima" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.getByRole("menuitem", { name: "Mover para baixo" }).click();
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[1], names[0], names[2]]);
  await expect(more(workouts(page).nth(1))).toBeFocused();
  await editRunningWorkout(page);
  await choose(more(exercises(page).nth(1)), "Mover para cima");
  await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 1, 3, 4, 5, 6));
  await choose(handle(sets(page).nth(2)), "Mover para cima");
  await expect.poll(() => loadsOf(sets(page))).toEqual(["10", "30", "20"]);
  await expect(handle(sets(page).nth(1))).toBeFocused();
});

test("mouse: a running workout moves sets by the number and exercises by the card", async ({
  page,
}) => {
  await editRunningWorkout(page);
  // A set moves alone.
  await hold(
    page,
    await centerOf(handle(sets(page).nth(2))),
    await placeOf(sets(page).first(), "above"),
  );
  const held = page.locator('li[data-held="pointer"]');
  await expect(held).toHaveCount(1);
  await expect(held).toHaveCSS("border-top-style", "dashed");
  await page.mouse.up();
  await expect.poll(() => loadsOf(sets(page))).toEqual(["30", "10", "20"]);
  expect(await orderOf(exercises(page))).toEqual(numbered(1, 2, 3, 4, 5, 6));
  // Selecting the text of a field moves nothing.
  const field = exercises(page)
    .first()
    .getByLabel(/^Descanso entre séries/);
  await field.fill("1234");
  const box = (await field.boundingBox())!;
  await hold(
    page,
    { x: box.x + box.width / 2 - 14, y: box.y + box.height / 2 },
    { x: box.x + box.width / 2 + 30, y: box.y + box.height / 2 },
  );
  await expect(page.locator("[data-held]")).toHaveCount(0);
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString().length ?? 0)).toBeGreaterThan(1);
  await field.fill("60");
  // The exercise moves from its name, past a taller card.
  const name = exercises(page).nth(1).getByRole("heading");
  await hold(page, await centerOf(name), await placeOf(exercises(page).first(), "above"));
  await expect(place(page, "Exercício 2, posição 1 de 6")).toBeAttached();
  await page.mouse.up();
  await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 1, 3, 4, 5, 6));
  await saveWorkout(page);
  await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 1, 3, 4, 5, 6));
  await expect.poll(() => loadsOf(sets(page))).toEqual(["30", "10", "20"]);
  // Out of the edit nothing moves.
  await hold(page, await centerOf(name), { x: 700, y: 900 });
  await expect(page.locator("[data-held]")).toHaveCount(0);
  await page.mouse.up();
  expect(await orderOf(exercises(page))).toEqual(numbered(2, 1, 3, 4, 5, 6));
});

test("keyboard: a running workout moves sets and exercises, and Enter opens the set menu", async ({
  page,
}) => {
  await editRunningWorkout(page);
  const number = page.getByRole("button", { name: "Tipo ou posição da Série 1" }).first();
  await number.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(number).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator('li[data-held="keyboard"]')).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(place(page, "Série 1, posição 3 de 3")).toBeAttached();
  await page.keyboard.press("Enter");
  await expect.poll(() => loadsOf(sets(page))).toEqual(["20", "30", "10"]);
  await expect(page.getByRole("menu")).toHaveCount(0);
  // The set takes the number of its new place.
  await expect(
    sets(page).nth(2).getByRole("button", { name: "Tipo ou posição da Série 3" }),
  ).toBeFocused();
  await page.keyboard.press("Alt+ArrowUp");
  await expect.poll(() => loadsOf(sets(page))).toEqual(["20", "10", "30"]);
  const grip = page.getByRole("button", { name: "Mover Exercício 1" });
  await grip.focus();
  await page.keyboard.press("Space");
  await expect(page.locator("[data-held]")).toHaveCount(1);
  for (let step = 0; step < 5; step++) await page.keyboard.press("ArrowDown");
  // The card is taller than the screen allows for all of them, so the page follows it.
  await expect(grip).toBeInViewport();
  // Quick keys end where slow ones do: the whole card, at the bottom of the screen.
  const last = exercises(page).last();
  await still(exercises(page));
  const bottom = await last.evaluate((row) => row.getBoundingClientRect().bottom - innerHeight);
  expect(Math.abs(bottom)).toBeLessThan(2);
  await page.keyboard.press("Space");
  await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 3, 4, 5, 6, 1));
  await expect(grip).toBeFocused();
  await saveWorkout(page);
  await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 3, 4, 5, 6, 1));
  await expect.poll(() => loadsOf(sets(page))).toEqual(["20", "10", "30"]);
});

test("reduced motion: a workout moves without an animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openProgram(page);
  await hold(
    page,
    await centerOf(workouts(page).first()),
    await placeOf(workouts(page).nth(2), "below"),
  );
  expect(
    await workouts(page).evaluateAll(
      (items) =>
        items.flatMap((item) => item.getAnimations()).filter((move) => move.playState === "running")
          .length,
    ),
  ).toBe(0);
  await page.mouse.up();
  await expect.poll(() => orderOf(workouts(page))).toEqual([names[1], names[2], names[0]]);
});

test.describe("touch", () => {
  test.use({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true });

  test("holding moves a workout, a tap opens it, and a swipe scrolls", async ({ page }) => {
    await openProgram(page);
    const url = page.url();
    const finger = await touch(page);
    await finger.hold(await centerOf(workouts(page).nth(2)));
    await expect(page.locator('li[data-held="pointer"]')).toHaveCount(1);
    await finger.move(await placeOf(workouts(page).first(), "above"));
    await finger.lift();
    await expect.poll(() => orderOf(workouts(page))).toEqual([names[2], names[0], names[1]]);
    // Holding and lifting without a move opens nothing.
    await finger.hold(await centerOf(workouts(page).first()));
    await expect(page.locator("[data-held]")).toHaveCount(1);
    await finger.lift();
    await expect(page.locator("[data-held]")).toHaveCount(0);
    expect(page.url()).toBe(url);
    // The page is short, so it gets room to scroll.
    await page.addStyleTag({ content: "main { padding-bottom: 60rem !important }" });
    for (const from of [workouts(page).nth(1), handle(workouts(page).nth(1))]) {
      const before = await page.evaluate(() => window.scrollY);
      const start = await centerOf(from);
      await finger.swipe(start, { x: start.x, y: start.y - 120 });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 50);
      await expect(page.locator("[data-held]")).toHaveCount(0);
    }
    expect(page.url()).toBe(url);
    expect(await orderOf(workouts(page))).toEqual([names[2], names[0], names[1]]);
    const opened = workouts(page).filter({ hasText: "Treino A" });
    await opened.scrollIntoViewIfNeeded();
    // Between the name and the menu, where the card has no control.
    const card = (await opened.boundingBox())!;
    await page.touchscreen.tap(card.x + card.width * 0.75, card.y + card.height / 2);
    await expect(page.getByRole("heading", { level: 1, name: "Treino A" })).toBeVisible();
  });

  test("holding moves a set and an exercise of a running workout", async ({ page }) => {
    await editRunningWorkout(page);
    const finger = await touch(page);
    // In the middle, because the page scrolls by itself near its edges.
    await sets(page)
      .nth(2)
      .evaluate((row) => row.scrollIntoView({ block: "center" }));
    await finger.hold(await centerOf(handle(sets(page).first())));
    await expect(page.locator('li[data-held="pointer"]')).toHaveCount(1);
    await finger.move(await placeOf(sets(page).nth(1), "below"));
    await finger.lift();
    await expect.poll(() => loadsOf(sets(page))).toEqual(["20", "10", "30"]);
    await expect(page.getByRole("menu")).toHaveCount(0);
    expect(await orderOf(exercises(page))).toEqual(numbered(1, 2, 3, 4, 5, 6));
    // A swipe that starts on the number of a set scrolls.
    const before = await page.evaluate(() => window.scrollY);
    const start = await centerOf(handle(sets(page).nth(2)));
    await finger.swipe(start, { x: start.x, y: start.y - 120 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 50);
    await exercises(page).nth(1).getByRole("heading").scrollIntoViewIfNeeded();
    await finger.hold(await centerOf(exercises(page).nth(1).getByRole("heading")));
    await expect(page.locator('li[data-held="pointer"]')).toHaveCount(1);
    const first = (await exercises(page).first().boundingBox())!;
    // Past the middle of the taller card above.
    await finger.move({ x: 180, y: Math.max(90, first.y + first.height / 2 - 30) });
    await expect(place(page, "Exercício 2, posição 1 de 6")).toBeAttached();
    await finger.lift();
    await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 1, 3, 4, 5, 6));
    await saveWorkout(page);
    await expect.poll(() => orderOf(exercises(page))).toEqual(numbered(2, 1, 3, 4, 5, 6));
    await expect.poll(() => loadsOf(sets(page))).toEqual(["20", "10", "30"]);
  });
});
