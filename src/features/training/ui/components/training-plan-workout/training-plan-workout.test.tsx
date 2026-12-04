import type { CivilDate } from "@/features/training/domain/training-day.types";
import { afterEach, describe, expect, it, vi } from "vitest";

import { trainingPlanDetailFixture } from "../../../../../../tests/unit/fixtures/training-plan-detail.fixture";
import { cleanup, render, screen, within } from "../../../../../../tests/support/render-localized";
import { TrainingPlanWorkout } from "./training-plan-workout";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);

const startAction = vi.fn(async () => ({ status: "idle" as const }));
const plan = trainingPlanDetailFixture();

describe("TrainingPlanWorkout", () => {
  it("shows the workout with each exercise's block, sets, prescribed text, rest, and notes", () => {
    render(
      <TrainingPlanWorkout
        plan={plan}
        session={plan.sessions[0]!}
        scheduledStart={null}
        startAction={startAction}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Push Workout" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Voltar ao plano" })).toHaveAttribute(
      "href",
      `/plans/${plan.id}`,
    );
    expect(
      screen.getByText(
        "training_2026_09_v1 · versão 1.1.0 · 40 min planejados · Intensidade: moderate",
      ),
    ).toBeVisible();
    expect(screen.getByText("Target duration includes warmup.")).toBeVisible();
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Parallel bar dip", "Decline push up"]);

    const dip = screen.getByRole("article", { name: "Parallel bar dip" });
    expect(within(dip).getByText("3 séries")).toBeVisible();
    expect(within(dip).getByText("10-12 repetitions")).toBeVisible();
    expect(within(dip).getByText("Descanso: 120s")).toBeVisible();
    expect(within(dip).getByText("Approximately 2 repetitions in reserve.")).toBeVisible();
    const decline = screen.getByRole("article", { name: "Decline push up" });
    expect(within(decline).getByText("Bloco 1B")).toBeVisible();
    expect(within(decline).getByText("Descanso: 90s")).toBeVisible();

    expect(screen.getByRole("button", { name: "Iniciar treino" })).toBeVisible();
  });

  it("opens today's scheduled occurrence instead of the dialog", () => {
    render(
      <TrainingPlanWorkout
        plan={plan}
        session={plan.sessions[0]!}
        scheduledStart={{ activityId: "a b", civilDate: "2026-12-04" as CivilDate }}
        startAction={startAction}
      />,
    );

    expect(screen.getByRole("link", { name: "Iniciar treino" })).toHaveAttribute(
      "href",
      "/workout/activity/a%20b?date=2026-12-04&start=1",
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["a warm-up of the active plan", plan, plan.sessions[3]!],
    ["a workout of a plan that is not active", { ...plan, active: false }, plan.sessions[0]!],
  ])("offers no start on %s", (_case, value, session) => {
    render(
      <TrainingPlanWorkout
        plan={value}
        session={session}
        scheduledStart={null}
        startAction={startAction}
      />,
    );

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("Iniciar treino")).toBeNull();
  });
});
