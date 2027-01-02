import { expect, test, type Page } from "@playwright/test";
import {
  clearWorkouts,
  db,
  seedProgram,
  today,
  workspaceId,
  type SeededProgram,
} from "./workout-seed";

test.describe.configure({ mode: "default" });

type Origin = "program" | "schedule";
type Marked = HTMLElement & { workoutMark?: number };
let program: SeededProgram;
const origins: Origin[] = ["program", "schedule"];
const workoutMenu = (page: Page) =>
  page.locator("[data-workout-screen] header").getByRole("button", { name: /^Mais ações/ });
/** Opens the menu of a running workout, reads whether it can be edited, and closes it. */
async function canEdit(page: Page) {
  await workoutMenu(page).click();
  const disabled = await page
    .getByRole("menuitem", { name: "Editar" })
    .getAttribute("aria-disabled");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  return disabled !== "true";
}
const startButton = (page: Page) => page.getByRole("button", { name: "Iniciar treino" });
const finishButton = (page: Page) => page.getByRole("button", { name: /Finalizar atividade/ });
const waiting = (page: Page) =>
  page.locator("main article header").getByText("Salvo só neste aparelho.");
const exercises = (page: Page) =>
  page.getByRole("list", { name: "Exercícios", exact: true }).locator(":scope > li");
const runs = () => db.workoutRun.findMany({ where: { workspaceId } });
const activities = () =>
  db.trainingDayActivity.findMany({ where: { workspaceId, deletedAt: null, role: "primary" } });

test.beforeAll(async () => {
  program = await seedProgram();
});
test.afterAll(async () => {
  await clearWorkouts();
  await db.$disconnect();
});
test.beforeEach(async ({ page }) => {
  await clearWorkouts();
  page.on("pageerror", (error) => {
    throw error;
  });
});

async function openWorkout(page: Page, origin: Origin) {
  if (origin === "program")
    await page.goto(`/programs/${program.planVersionId}?workout=${program.workoutId}`);
  else {
    const { id } = await program.scheduleWorkout();
    await page.goto(`/workout/activity/${id}?date=${today()}`);
  }
  await expect(startButton(page)).toBeEnabled();
  await expect(exercises(page)).toHaveCount(6);
}

/** Marks the elements themselves, so a new element in their place has no mark. */
async function markScreen(page: Page) {
  await page.evaluate(() => {
    const article = document.querySelector<Marked>("main article")!;
    article.workoutMark = -1;
    article.querySelector<Marked>("h1")!.workoutMark = -2;
    article.querySelectorAll<Marked>('ol[aria-label="Exercícios"] > li').forEach((item, index) => {
      item.workoutMark = index;
      item.querySelector<Marked>("h3")!.workoutMark = index;
    });
  });
}

const readMarks = (page: Page) =>
  page.evaluate(() => ({
    screen: document.querySelector<Marked>("main article")?.workoutMark ?? null,
    title: document.querySelector<Marked>("main article h1")?.workoutMark ?? null,
    names: [
      ...document.querySelectorAll<Marked>('main article ol[aria-label="Exercícios"] > li h3'),
    ].map((name) => name.workoutMark ?? null),
    exercises: [
      ...document.querySelectorAll<Marked>('main article ol[aria-label="Exercícios"] > li'),
    ].map((item) => item.workoutMark ?? null),
  }));
const order = [0, 1, 2, 3, 4, 5];
const kept = { screen: -1, title: -2, names: order, exercises: order };

/** Ends every server action, and only them, as a server that does not answer. */
async function cutServer(page: Page) {
  const block = (route: Parameters<Parameters<Page["route"]>[1]>[0]) =>
    route.request().method() === "POST" ? route.abort() : route.fallback();
  await page.route("**/*", block);
  return async () => {
    await page.unroute("**/*", block);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
  };
}

/** Counts the frames that show the start button, from the first one of each page load. */
const watchStart = (page: Page) =>
  page.addInitScript(() => {
    const state = window as unknown as { startShown: number };
    state.startShown = 0;
    const look = () => {
      for (const button of document.querySelectorAll<HTMLElement>("main button"))
        if (
          button.textContent?.includes("Iniciar treino") &&
          button.checkVisibility({ visibilityProperty: true })
        )
          state.startShown++;
      requestAnimationFrame(look);
    };
    look();
  });

async function recordFirstSet(page: Page) {
  const card = exercises(page).first();
  await card.getByLabel("Série 1 Repetições").fill("10");
  await card.getByLabel("Série 1 Carga (kg)").fill("22");
  await card.getByRole("checkbox", { name: "Confirmar série 1" }).click();
  await expectFirstSet(page);
}

async function expectFirstSet(page: Page) {
  const card = exercises(page).first();
  await expect(card.getByLabel("Série 1 Repetições")).toHaveValue("10");
  await expect(card.getByLabel("Série 1 Carga (kg)")).toHaveValue("22");
  await expect(card.getByRole("checkbox", { name: "Confirmar série 1" })).toBeChecked();
}

async function finish(page: Page) {
  await finishButton(page).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Intensidade").selectOption("moderate");
  await dialog.getByLabel("Disposição durante a atividade").selectOption("normal");
  await dialog.getByRole("button", { name: "Salvar registro" }).click();
  await page.getByRole("button", { name: "Finalizar", exact: true }).click();
}

for (const origin of origins) {
  test(`${origin}: starting keeps the screen, the address, and the scroll`, async ({ page }) => {
    await openWorkout(page, origin);
    await page.getByRole("button", { name: "Aquecimento", exact: true }).click();
    await markScreen(page);
    await page.evaluate(() => window.scrollTo({ top: 160 }));
    const before = { url: page.url(), scroll: await page.evaluate(() => window.scrollY) };
    expect(before.scroll).toBeGreaterThan(100);
    // The press itself must not scroll, so the button is pressed in place.
    await startButton(page).evaluate((button: HTMLElement) => button.click());
    await expect(finishButton(page)).toBeVisible();
    await expect(
      page.locator("[data-workout-screen] header").getByRole("button", { name: /^Mais ações/ }),
    ).toBeVisible();
    await expect(startButton(page)).toHaveCount(0);
    await expect.poll(async () => (await runs()).length).toBe(1);
    await page.waitForLoadState("networkidle");
    expect(await readMarks(page)).toEqual(kept);
    expect(page.url()).toBe(before.url);
    expect(await page.evaluate(() => window.scrollY)).toBe(before.scroll);
    await expect(page.getByRole("button", { name: "Aquecimento", exact: true })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(await activities()).toHaveLength(1);
  });

  test(`${origin}: editing keeps the screen, before the start and during the workout`, async ({
    page,
  }) => {
    await openWorkout(page, origin);
    await markScreen(page);
    const url = page.url();
    const edit = page.getByRole("button", { name: "Editar", exact: true });
    const field = await exercises(page).first().getByLabel("Série 1 Carga (kg)").elementHandle();
    const openAndClose = async (open: () => Promise<void>) => {
      await open();
      await expect(page.getByRole("button", { name: /^Mover/ }).first()).toBeVisible();
      expect(await readMarks(page)).toEqual(kept);
      await page.getByRole("button", { name: "Cancelar", exact: true }).click();
      await expect(page.getByRole("button", { name: /^Mover/ })).toHaveCount(0);
      expect(await readMarks(page)).toEqual(kept);
      expect(page.url()).toBe(url);
    };
    await openAndClose(() => edit.click());
    expect(await field!.evaluate((input) => input.isConnected)).toBe(true);
    await startButton(page).click();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await expect.poll(() => canEdit(page)).toBe(true);
    await openAndClose(async () => {
      await workoutMenu(page).click();
      await page.getByRole("menuitem", { name: "Editar" }).click();
      await expect(page.getByRole("button", { name: "Salvar", exact: true })).toBeFocused();
    });
    await expect(workoutMenu(page)).toBeFocused();
  });

  test(`${origin}: a slow server moves nothing on the screen`, async ({ page }) => {
    // Where the lines of the header would wrap first.
    await page.setViewportSize({ width: 375, height: 812 });
    await openWorkout(page, origin);
    await markScreen(page);
    await page.evaluate(() => window.scrollTo({ top: 160 }));
    // Starting shows the fields of the sets, so what must not move is the top of the exercises.
    const top = () =>
      exercises(page)
        .first()
        .evaluate((item) => item.getBoundingClientRect().top);
    const headerHeight = () =>
      page
        .locator("main article header")
        .evaluate((header) => header.getBoundingClientRect().height);
    const before = await top();
    const height = await headerHeight();
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") await held;
      await route.continue();
    });
    await startButton(page).evaluate((button: HTMLElement) => button.click());
    await expect(waiting(page)).toBeVisible();
    expect(await top()).toBe(before);
    expect(await headerHeight()).toBe(height);
    answer();
    await expect(waiting(page)).toHaveCount(0);
    await expect.poll(async () => (await runs()).length).toBe(1);
    await expect.poll(() => canEdit(page)).toBe(true);
    expect(await top()).toBe(before);
    expect(await headerHeight()).toBe(height);
    expect(await readMarks(page)).toEqual(kept);
  });

  test(`${origin}: starting with the keyboard leaves the focus on finishing`, async ({ page }) => {
    await openWorkout(page, origin);
    await startButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(finishButton(page)).toBeFocused();
    await expect(page.getByText("Treino iniciado.", { exact: true })).toBeAttached();
    // A start still on its way would reach the next test.
    await expect.poll(async () => (await runs()).length).toBe(1);
  });

  test(`${origin}: a reload opens the workout running, with its sets`, async ({ page }) => {
    await openWorkout(page, origin);
    await startButton(page).click();
    await expect(finishButton(page)).toBeVisible();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await recordFirstSet(page);
    await watchStart(page);
    await page.reload();
    await expect(finishButton(page)).toBeVisible();
    await expectFirstSet(page);
    expect(
      await page.evaluate(() => (window as unknown as { startShown: number }).startShown),
    ).toBe(0);
    await expect(page.getByText(/Finalize ou descarte o treino em andamento/)).toHaveCount(0);
  });

  test(`${origin}: the workout starts and records while the server does not answer`, async ({
    page,
  }) => {
    await openWorkout(page, origin);
    const answer = await cutServer(page);
    const pressed = Date.now();
    await startButton(page).click();
    await expect(finishButton(page)).toBeVisible();
    await recordFirstSet(page);
    await expect(waiting(page)).toBeVisible();
    expect(await canEdit(page)).toBe(false);
    expect(await runs()).toHaveLength(0);
    const address = page.url();
    await page.goto("/programs");
    await page.goto(address);
    await expect(finishButton(page)).toBeVisible();
    await expectFirstSet(page);
    // Later than the press, so the original time can be told apart.
    await page.waitForTimeout(2500);
    await answer();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await expect(waiting(page)).toHaveCount(0);
    await expectFirstSet(page);
    const [run] = await runs();
    expect(Math.abs(run!.startedAt.getTime() - pressed)).toBeLessThan(2000);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.reload();
    await expect(finishButton(page)).toBeVisible();
    await expectFirstSet(page);
    expect(await activities()).toHaveLength(1);
    expect(await runs()).toHaveLength(1);
  });

  test(`${origin}: a refused start says why and waits for the choice`, async ({ page }) => {
    await openWorkout(page, origin);
    const planned = (await activities()).length;
    const other = await program.scheduleOther();
    await db.workoutRun.create({
      data: {
        workspaceId,
        activityId: other.id,
        civilDate: today(),
        startedAt: new Date(),
        intervals: [{ startedAt: new Date().toISOString(), endedAt: null }],
        composition: { workoutId: program.otherWorkoutId, exercises: [] },
      },
    });
    await startButton(page).click();
    const reason = page.getByRole("alert").filter({ hasText: "Há outro treino em andamento" });
    await expect(reason).toBeVisible();
    await recordFirstSet(page);
    expect(await activities()).toHaveLength(planned + 1);
    await expect(reason.getByRole("link", { name: "Retomar" })).toHaveAttribute(
      "href",
      new RegExp(other.id),
    );
    await page.reload();
    await expect(reason).toBeVisible();
    await expectFirstSet(page);
    await reason.getByRole("button", { name: "Descartar treino" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Descartar treino" }).click();
    await expect(finishButton(page)).toHaveCount(0);
    expect((await runs())[0]!.activityId).toBe(other.id);
  });

  test(`${origin}: finishing keeps the screen, and an exercise can still be corrected`, async ({
    page,
  }) => {
    await openWorkout(page, origin);
    await startButton(page).click();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await recordFirstSet(page);
    await markScreen(page);
    const address = page.url();
    await finish(page);
    await expect(page.getByRole("button", { name: "Corrigir avaliação" })).toBeVisible();
    await expect(finishButton(page)).toHaveCount(0);
    expect(await readMarks(page)).toEqual(kept);
    expect(page.url()).toBe(address);
    const card = exercises(page).first();
    await card.getByRole("button", { name: "Corrigir exercício" }).click();
    const correction = card.locator("form");
    await correction.getByLabel("Série 1 Repetições").fill("9");
    await correction.getByRole("button", { name: "Salvar correção" }).click();
    await expect
      .poll(
        async () =>
          (
            await db.trainingActivitySetExecution.findMany({
              where: { workspaceId, setNumber: 1, value: 9 },
            })
          ).length,
      )
      .toBe(1);
    expect(await readMarks(page)).toEqual(kept);
    expect(await runs()).toHaveLength(0);
  });

  test(`${origin}: pausing keeps the screen and blocks the sets until the workout goes on`, async ({
    page,
  }) => {
    await openWorkout(page, origin);
    // The narrow header has the least room for the line of the pause.
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(page.getByRole("button", { name: "Pausar treino" })).toHaveCount(0);
    await startButton(page).click();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await markScreen(page);
    const load = exercises(page).first().getByLabel("Série 1 Carga (kg)");
    await load.fill("42");
    const top = async () => (await exercises(page).first().boundingBox())!.y;
    const before = await top();
    await page.getByRole("button", { name: "Pausar treino" }).click();
    await expect(load).toBeDisabled();
    expect(await top()).toBe(before);
    await page.reload();
    await expect(page.getByRole("button", { name: "Continuar treino" })).toBeEnabled();
    await expect(load).toBeDisabled();
    await page.getByRole("button", { name: "Continuar treino" }).click();
    await expect(load).toBeEnabled();
    await expect(load).toHaveValue("42");
  });

  test(`${origin}: discarding brings the start back on the same screen`, async ({ page }) => {
    await openWorkout(page, origin);
    await markScreen(page);
    const address = page.url();
    await startButton(page).click();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await page
      .locator("[data-workout-screen] header")
      .getByRole("button", { name: /^Mais ações/ })
      .click();
    await page.getByRole("menuitem", { name: "Descartar treino" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Descartar treino" }).click();
    await expect(startButton(page)).toBeEnabled();
    await expect.poll(async () => (await runs()).length).toBe(0);
    expect(await readMarks(page)).toEqual(kept);
    expect(page.url()).toBe(address);
  });
}

test("Back during a workout returns to the page that opened it", async ({ page }) => {
  const programHref = `/programs/${program.planVersionId}`;
  const back = page.locator("main article header").getByRole("link").first();
  const startAndLeave = async (leave: () => Promise<unknown>, address: RegExp) => {
    await expect(startButton(page)).toBeEnabled();
    await startButton(page).click();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await leave();
    await expect(page).toHaveURL(address);
    expect(await runs()).toHaveLength(1);
    await expect(page.locator("[data-active-workout]")).toBeVisible();
    await clearWorkouts();
    await page.evaluate(() => window.localStorage.clear());
  };
  const programAddress = new RegExp(`${programHref}$`);
  for (const leave of [() => back.click(), () => page.goBack()]) {
    await page.goto(programHref);
    await page.getByRole("link", { name: "Treino A" }).click();
    await startAndLeave(leave, programAddress);

    await page.goto("/training");
    await page.getByRole("link", { name: /Treino A/ }).click();
    await startAndLeave(leave, /\/training$/);

    const { id } = await program.scheduleWorkout();
    await page.goto(`/workout?date=${today()}&days=3`);
    await page
      .getByRole("button", { name: /Treino A/ })
      .first()
      .click();
    await page.locator(`a[href*="${id}"]`).click();
    await startAndLeave(leave, /\/workout\?.*days=3/);
  }
});

test("Back during a workout without a previous page follows the address", async ({ browser }) => {
  const programHref = `/programs/${program.planVersionId}`;
  const { id } = await program.scheduleWorkout();
  for (const [address, expected] of [
    [`${programHref}?workout=${program.workoutId}`, new RegExp(`${programHref}$`)],
    [`/workout/activity/${id}?date=${today()}`, new RegExp(`/workout\\?date=${today()}$`)],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(address);
    await expect(startButton(page)).toBeEnabled();
    await startButton(page).click();
    await expect.poll(async () => (await runs()).length).toBe(1);
    await page.locator("main article header").getByRole("link").first().click();
    await expect(page).toHaveURL(expected);
    expect(await runs()).toHaveLength(1);
    await context.close();
    await db.workoutRun.deleteMany({ where: { workspaceId } });
  }
});

test("the bar ends the workout on the server, and its program opens to edit again", async ({
  page,
}) => {
  await openWorkout(page, "program");
  await startButton(page).click();
  await expect.poll(async () => (await runs()).length).toBe(1);
  await expect.poll(() => canEdit(page)).toBe(true);
  await page.goto(`/programs/${program.planVersionId}`);
  const locked = page.getByText("Finalize ou descarte o treino em andamento");
  await expect(locked).toBeVisible();
  const mark = (list: Marked[]) => list.forEach((item) => (item.workoutMark = 1));
  // The title is not here: it gets its pencil back.
  const parts = page.locator("main article, main article li");
  await parts.evaluateAll(mark as (list: (HTMLElement | SVGElement)[]) => void);
  const count = await parts.count();
  const address = page.url();
  await page.getByRole("button", { name: "Descartar execução" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Descartar execução" }).click();
  await expect(page.locator("[data-active-workout]")).toHaveCount(0);
  await expect(locked).toHaveCount(0);
  expect(await runs()).toHaveLength(0);
  expect(page.url()).toBe(address);
  const marks = await parts.evaluateAll((list) => list.map((item) => (item as Marked).workoutMark));
  expect(marks).toEqual(Array(count).fill(1));
});

test("another browser resumes the workout with its clock, without its sets, and discards it", async ({
  page,
  browser,
}) => {
  await openWorkout(page, "schedule");
  await startButton(page).click();
  await expect.poll(async () => (await runs()).length).toBe(1);
  await recordFirstSet(page);
  const startedAt = new Date(Date.now() - 20 * 60_000);
  await db.workoutRun.updateMany({
    where: { workspaceId },
    data: { startedAt, intervals: [{ startedAt: startedAt.toISOString(), endedAt: null }] },
  });
  for (const width of [1280, 375]) {
    const context = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      viewport: { width, height: 800 },
    });
    const other = await context.newPage();
    await watchStart(other);
    for (const origin of ["program", "schedule"] as const) {
      await other.goto(
        `/programs/${program.planVersionId}${origin === "program" ? `?workout=${program.workoutId}` : ""}`,
      );
      if (origin === "schedule")
        await other.getByRole("link", { name: "Retomar", exact: true }).click();
      await expect(other.getByRole("button", { name: "Pausar treino" })).toBeEnabled();
      await expect(other.getByText(/^00:2\d:\d\d$/).first()).toBeVisible();
      await expect(exercises(other).first().getByLabel("Série 1 Repetições")).toHaveValue("");
      expect(await canEdit(other)).toBe(true);
      expect(
        await other.evaluate(() => (window as unknown as { startShown: number }).startShown),
      ).toBe(0);
    }
    if (width === 375) {
      await workoutMenu(other).click();
      await other.getByRole("menuitem", { name: "Descartar treino" }).click();
      await other.getByRole("dialog").getByRole("button", { name: "Descartar treino" }).click();
      await expect(startButton(other)).toBeEnabled();
      await expect.poll(async () => (await runs()).length).toBe(0);
      // The program is free again, so its pencil works.
      await expect(
        other.locator("[data-workout-screen] header").getByRole("button", { name: "Editar" }),
      ).toBeEnabled();
    }
    await context.close();
  }
});
