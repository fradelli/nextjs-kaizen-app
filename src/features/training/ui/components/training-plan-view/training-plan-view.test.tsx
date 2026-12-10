import { NextIntlClientProvider } from "next-intl";
import type { CivilDate } from "@/features/training/domain/training-day.types";
import { afterEach, describe, expect, it, vi } from "vitest";

import en from "../../../../../../messages/en.json";
import { trainingPlanDetailFixture } from "../../../../../../tests/unit/fixtures/training-plan-detail.fixture";
import { cleanup, render, screen, within } from "../../../../../../tests/support/render-localized";
import { TrainingPlanView } from "./training-plan-view";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);

const startAction = vi.fn(async () => ({ status: "idle" as const }));

describe("TrainingPlanView", () => {
  it("shows every workout and exercise, main workouts before warm-ups, each opening its page", () => {
    const plan = trainingPlanDetailFixture();
    render(<TrainingPlanView plan={plan} scheduledStarts={{}} startAction={startAction} />);

    expect(screen.getByRole("heading", { level: 1, name: "training_2026_09_v1" })).toBeVisible();
    expect(screen.getByText("Ativo")).toBeVisible();
    expect(screen.getByText("versão 1.1.0")).toBeVisible();
    expect(screen.getByRole("link", { name: "Planos" })).toHaveAttribute("href", "/plans");
    const workouts = within(screen.getByRole("list", { name: "Treinos" })).getAllByRole("article");
    expect(workouts.map((workout) => workout.getAttribute("aria-labelledby"))).toEqual([
      "training-plan-session-t1",
      "training-plan-session-t2",
      "training-plan-session-pre_fv",
      "training-plan-session-pre_t1",
    ]);

    const push = screen.getByRole("article", { name: "Push Workout" });
    expect(within(push).getByRole("link", { name: /Push Workout/ })).toHaveAttribute(
      "href",
      `/plans/${plan.id}/t1`,
    );
    expect(within(push).getByText("40 min planejados · Intensidade: moderate")).toBeVisible();
    expect(within(push).getByText("Target duration includes warmup.")).toBeVisible();
    expect(
      within(within(push).getByRole("list", { name: "Exercícios" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Parallel bar dip · 3 séries · 10-12 repetitions",
      "Decline push up · 2 séries · 10-12",
    ]);

    const warmup = screen.getByRole("article", { name: "Push Warmup" });
    expect(within(warmup).getByText("Aquecimento")).toBeVisible();
    expect(within(warmup).getByText("Arm circles", { exact: false })).toBeVisible();
  });

  it("offers a start only on main workouts of the active plan and no edit action", () => {
    render(
      <TrainingPlanView
        plan={trainingPlanDetailFixture()}
        scheduledStarts={{ t2: { activityId: "activity-1", civilDate: "2026-12-04" as CivilDate } }}
        startAction={startAction}
      />,
    );

    expect(
      within(screen.getByRole("article", { name: "Push Workout" })).getByRole("button", {
        name: "Iniciar treino",
      }),
    ).toBeVisible();
    expect(
      within(screen.getByRole("article", { name: "Pull Workout" })).getByRole("link", {
        name: "Iniciar treino",
      }),
    ).toHaveAttribute("href", "/workout/activity/activity-1?date=2026-12-04&start=1");
    for (const name of ["Push Warmup", "Footvolley Warmup"]) {
      const warmup = screen.getByRole("article", { name });
      expect(within(warmup).queryByRole("button")).toBeNull();
      expect(within(warmup).queryByText("Iniciar treino")).toBeNull();
    }
    expect(screen.queryByText(/Editar|Edit/)).toBeNull();
  });

  it("offers no start on a plan that is not active", () => {
    const { container } = render(
      <TrainingPlanView
        plan={trainingPlanDetailFixture({ active: false })}
        scheduledStarts={{}}
        startAction={startAction}
      />,
    );

    expect(screen.getByText("Disponível")).toBeVisible();
    expect(
      screen.getByText("versão 1.1.0 · Só o plano ativo permite iniciar um treino."),
    ).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("Iniciar treino")).toBeNull();
    expect(container.querySelector("form")).toBeNull();
  });

  it("follows the resolved locale", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <TrainingPlanView
          plan={trainingPlanDetailFixture()}
          scheduledStarts={{}}
          startAction={startAction}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("version 1.1.0")).toBeVisible();
    expect(screen.getAllByText("Warm-up")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Start workout" })).toHaveLength(2);
  });
});
