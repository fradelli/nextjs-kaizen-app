import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { centerOf, hold, touch } from "./schedule-page";
import { clearWorkouts, db, seedProgram, workspaceId } from "./workout-seed";

test.describe.configure({ mode: "default" });

const date = new Date("2026-09-01T00:00:00Z");
const plans = (page: Page, list = "Programas de treino") =>
  page.getByRole("list", { name: list }).locator(":scope > li");
const orderOf = (rows: Locator) => rows.evaluateAll((items) => items.map((item) => item.ariaLabel));
const question = (page: Page, name: string) =>
  page.getByRole("dialog", { name: `Tornar “${name}” o programa principal?` });

async function topOf(row: Locator) {
  const box = (await row.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + 2 };
}

async function clearPrograms() {
  await clearWorkouts();
  // The history keeps every version, so the programs of an earlier test only leave the list.
  const now = new Date();
  await db.trainingPlanActivation.updateMany({
    where: { workspaceId, supersededAt: null },
    data: { supersededAt: now },
  });
  await db.trainingPlan.updateMany({ where: { workspaceId }, data: { deletedAt: now } });
  await db.nutritionPlan.updateMany({ where: { workspaceId }, data: { deletedAt: now } });
}

test.beforeEach(async ({ page }) => {
  await clearPrograms();
  await seedProgram();
  for (const [name, minutes] of [
    ["Programa antigo", 1],
    ["Programa novo", 2],
  ] as const) {
    const source = { workspaceId, planId: randomUUID(), version: "revision-1" };
    const version = await db.trainingPlanVersion.create({
      data: { ...source, sourceStatus: "authored", sourceCreatedOn: date, sourceUpdatedOn: date },
    });
    const { planId } = source;
    const createdAt = new Date(Date.now() + minutes * 60_000);
    await db.trainingPlan.create({
      data: {
        id: randomUUID(),
        workspaceId,
        planId,
        currentVersionId: version.id,
        revision: 1,
        createdAt,
      },
    });
    await db.trainingPlanName.create({ data: { workspaceId, planId, name } });
  }
  page.on("pageerror", (error) => {
    throw error;
  });
});
test.afterAll(async () => {
  await clearPrograms();
  await db.$disconnect();
});

const initial = ["Programa do teste", "Programa novo", "Programa antigo"];

test("mouse: a program keeps its new place, and the one dropped at the top becomes the main one", async ({
  page,
}) => {
  await page.goto("/programs");
  await expect.poll(() => orderOf(plans(page))).toEqual(initial);
  const url = page.url();
  await hold(page, await centerOf(plans(page).nth(2)), await topOf(plans(page).nth(1)));
  await page.mouse.up();
  const ordered = ["Programa do teste", "Programa antigo", "Programa novo"];
  await expect.poll(() => orderOf(plans(page))).toEqual(ordered);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect
    .poll(() =>
      db.trainingPlan.count({ where: { workspaceId, deletedAt: null, position: { not: null } } }),
    )
    .toBe(3);
  await page.reload();
  await expect.poll(() => orderOf(plans(page))).toEqual(ordered);

  // Giving up returns the card, and the main program stays.
  await hold(page, await centerOf(plans(page).nth(2)), await topOf(plans(page).first()));
  await page.mouse.up();
  await expect(question(page, "Programa novo")).toBeVisible();
  await expect(question(page, "Programa novo")).toContainText("“Programa do teste” deixa de ser");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect.poll(() => orderOf(plans(page))).toEqual(ordered);
  await expect(plans(page).first()).toContainText("Principal");

  await hold(page, await centerOf(plans(page).nth(2)), await topOf(plans(page).first()));
  await page.mouse.up();
  await question(page, "Programa novo")
    .getByRole("button", { name: "Definir como principal" })
    .click();
  const last = ["Programa novo", "Programa do teste", "Programa antigo"];
  await expect(plans(page).first()).toContainText("Principal");
  expect(await orderOf(plans(page))).toEqual(last);
  await page.reload();
  await expect.poll(() => orderOf(plans(page))).toEqual(last);
  await expect(plans(page).first()).toContainText("Principal");
  await expect(plans(page).getByText("Principal", { exact: true })).toHaveCount(1);
  expect(page.url()).toBe(url);
});

test("the page, its scroll, and its cards stay while a program moves and becomes the main one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 420 });
  await page.goto("/programs");
  await expect.poll(() => orderOf(plans(page))).toEqual(initial);
  await page.evaluate(() => scrollTo(0, 80));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(80);
  const kept = await page.evaluateHandle(() => {
    const busy: string[] = [];
    new MutationObserver(() => {
      if (document.querySelector('main [aria-busy="true"], [data-slot*="skeleton"]'))
        busy.push("loading");
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
    return { busy, elements: [...document.querySelectorAll("main, main input, main ul > li")] };
  });
  const url = page.url();
  const expectSameScreen = async () => {
    const now = await kept.evaluate(({ busy, elements }) => ({
      busy,
      count: elements.length,
      connected: elements.filter((element) => element.isConnected).length,
      scroll: scrollY,
    }));
    expect(now).toEqual({ busy: [], count: now.count, connected: now.count, scroll: 80 });
    expect(now.count).toBeGreaterThan(initial.length);
    expect(page.url()).toBe(url);
  };

  await hold(page, await centerOf(plans(page).nth(2)), await topOf(plans(page).nth(1)));
  await page.mouse.up();
  await expect.poll(() => orderOf(plans(page))).toEqual([initial[0], initial[2], initial[1]]);
  await expect
    .poll(() => db.trainingPlan.count({ where: { workspaceId, position: { not: null } } }))
    .toBeGreaterThanOrEqual(3);
  await expectSameScreen();

  await hold(page, await centerOf(plans(page).nth(1)), await topOf(plans(page).first()));
  await page.mouse.up();
  await question(page, "Programa antigo")
    .getByRole("button", { name: "Definir como principal" })
    .click();
  await expect(question(page, "Programa antigo")).toHaveCount(0);
  await expect(plans(page).first()).toContainText("Principal");
  expect(await orderOf(plans(page))).toEqual([initial[2], initial[0], initial[1]]);
  await expectSameScreen();
});

test("keyboard and menu: a program moves and asks at the top as the drag does", async ({
  page,
}) => {
  await page.goto("/programs");
  await page.getByRole("button", { name: "Mover Programa antigo" }).focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect
    .poll(() => orderOf(plans(page)))
    .toEqual(["Programa do teste", "Programa antigo", "Programa novo"]);
  await expect(page.getByRole("button", { name: "Mover Programa antigo" })).toBeFocused();
  await page.getByRole("button", { name: "Mais ações: Programa antigo" }).click();
  await page.getByRole("menuitem", { name: "Mover para cima" }).click();
  await expect(question(page, "Programa antigo")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect
    .poll(() => orderOf(plans(page)))
    .toEqual(["Programa do teste", "Programa antigo", "Programa novo"]);
});

test("nutrition: an incomplete program orders like the others, and says why it is not the main one", async ({
  page,
}) => {
  for (const [name, minutes] of [
    ["Semana", 1],
    ["Férias", 2],
    ["Viagem", 3],
  ] as const) {
    const planId = randomUUID();
    const version = await db.nutritionPlanVersion.create({
      data: {
        workspaceId,
        planId,
        version: "revision-1",
        lifecycleStatus: "authored",
        sourceCreatedOn: date,
        sourceUpdatedOn: date,
        effectiveFrom: date,
        timezone: "America/Sao_Paulo",
      },
    });
    await db.nutritionPlan.create({
      data: {
        workspaceId,
        planId,
        name,
        currentVersionId: version.id,
        createdAt: new Date(Date.now() + minutes * 60_000),
      },
    });
  }
  const list = "Programas alimentares";
  await page.goto("/programs/nutrition");
  await expect.poll(() => orderOf(plans(page, list))).toEqual(["Viagem", "Férias", "Semana"]);
  await hold(page, await centerOf(plans(page, list).nth(2)), await topOf(plans(page, list).nth(1)));
  await page.mouse.up();
  const ordered = ["Viagem", "Semana", "Férias"];
  await expect.poll(() => orderOf(plans(page, list))).toEqual(ordered);
  await expect
    .poll(() =>
      db.nutritionPlan.count({ where: { workspaceId, deletedAt: null, position: { not: null } } }),
    )
    .toBe(3);
  await page.reload();
  await expect.poll(() => orderOf(plans(page, list))).toEqual(ordered);
  await hold(
    page,
    await centerOf(plans(page, list).nth(2)),
    await topOf(plans(page, list).first()),
  );
  await page.mouse.up();
  await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).first().click();
  await expect.poll(() => orderOf(plans(page, list))).toEqual(ordered);
});

test.describe("touch", () => {
  test.use({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });

  test("holding moves a program, and the question at the top stays open", async ({ page }) => {
    await page.goto("/programs");
    await expect.poll(() => orderOf(plans(page))).toEqual(initial);
    const finger = await touch(page);
    await finger.hold(await centerOf(plans(page).nth(1)));
    await expect(page.locator('li[data-held="pointer"]')).toHaveCount(1);
    await finger.move(await topOf(plans(page).first()));
    await finger.lift();
    await expect(question(page, "Programa novo")).toBeVisible();
    // The click that follows the finger must not answer or close it.
    await page.waitForTimeout(500);
    await expect(question(page, "Programa novo")).toBeVisible();
    await page.getByRole("button", { name: "Definir como principal" }).tap();
    await expect(plans(page).first()).toContainText("Principal");
    await expect.poll(() => orderOf(plans(page))).toEqual([initial[1], initial[0], initial[2]]);
  });
});
