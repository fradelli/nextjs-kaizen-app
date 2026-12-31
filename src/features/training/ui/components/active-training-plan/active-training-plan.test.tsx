import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";

import en from "../../../../../../messages/en.json";
import { trainingPlanDetailFixture } from "../../../../../../tests/unit/fixtures/training-plan-detail.fixture";
import { cleanup, render, screen, within } from "../../../../../../tests/support/render-localized";
import { ActiveTrainingPlan } from "./active-training-plan";

afterEach(cleanup);

const planPath = "/programs/8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";
const plan = trainingPlanDetailFixture({ name: "Força em casa" });

describe("ActiveTrainingPlan", () => {
  it("lists every workout in plan order and the warm-ups apart, each marked as opened from here", () => {
    render(<ActiveTrainingPlan plan={plan} />);

    expect(screen.getByRole("heading", { level: 1, name: "Força em casa" })).toBeVisible();
    expect(screen.getByText("2 treinos")).toBeVisible();
    expect(screen.getByRole("link", { name: "Trocar programa" })).toHaveAttribute(
      "href",
      "/programs",
    );

    const workouts = screen.getByRole("list", { name: "Treinos" });
    expect(
      within(workouts)
        .getAllByRole("listitem")
        .map((workout) => workout.textContent),
    ).toEqual([
      expect.stringMatching(/^APush Workout2 exercícios·Duração planejada:~ 40 min$/),
      expect.stringMatching(/^BPull Workout1 exercício·Duração planejada:~ 45 min$/),
    ]);
    const hrefs = (container: HTMLElement) =>
      within(container)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));
    expect(hrefs(workouts)).toEqual([
      `${planPath}?workout=t1&from=training`,
      `${planPath}?workout=t2&from=training`,
    ]);
    expect(hrefs(screen.getByRole("region", { name: "Aquecimentos" }))).toEqual([
      `${planPath}?workout=pre_fv&from=training`,
      `${planPath}?workout=pre_t1&from=training`,
    ]);
  });

  it("offers no control that edits, renames, deletes, or activates", () => {
    render(<ActiveTrainingPlan plan={plan} />);

    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("links to Plans when no plan is active", () => {
    render(<ActiveTrainingPlan plan={null} />);

    expect(screen.getByRole("heading", { level: 1, name: "Treinos" })).toHaveClass("sr-only");
    expect(
      screen.getByRole("heading", { level: 2, name: "Nenhum programa principal" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Escolher em Programas" })).toHaveAttribute(
      "href",
      "/programs",
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("has its own message for a plan without main workouts and still shows its warm-ups", () => {
    const warmups = plan.sessions.filter((session) => session.assignmentRole !== "main");
    render(<ActiveTrainingPlan plan={{ ...plan, sessions: warmups }} />);

    expect(screen.getByRole("heading", { level: 1, name: "Força em casa" })).toBeVisible();
    expect(screen.queryByText(/0 treino/)).toBeNull();
    expect(
      screen.getByRole("heading", { level: 2, name: "Este programa ainda não tem treinos" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Abrir Programas" })).toHaveAttribute(
      "href",
      "/programs",
    );
    expect(screen.queryByRole("list", { name: "Treinos" })).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Aquecimentos" })).getAllByRole("listitem"),
    ).toHaveLength(2);
  });

  it("follows the resolved locale and names an unnamed plan as Plans does", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ActiveTrainingPlan plan={trainingPlanDetailFixture()} />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Unnamed program" })).toBeVisible();
    expect(screen.getByText("2 workouts")).toBeVisible();
    expect(screen.getByRole("link", { name: "Change program" })).toBeVisible();
  });
});
