import type { CivilDate } from "@/features/training/domain/training-day.types";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  trainingPlanDetailFixture,
  trainingPlanWorkoutFixture,
} from "../../../../../../tests/unit/fixtures/training-plan-detail.fixture";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "../../../../../../tests/support/render-localized";
import { TrainingPlanWorkout } from "./training-plan-workout";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(cleanup);

const startAction = vi.fn(async () => ({ status: "idle" as const }));

describe("TrainingPlanWorkout", () => {
  it("shows the workout screen read only, with one empty set per prescribed set", () => {
    render(
      <TrainingPlanWorkout
        workout={trainingPlanWorkoutFixture()}
        scheduledStart={null}
        startAction={startAction}
      />,
    );

    expect(screen.getByRole("link", { name: "Voltar ao programa" })).toHaveAttribute(
      "href",
      "/programs/8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11",
    );
    expect(screen.getByRole("heading", { level: 2, name: "Push Workout" })).toBeVisible();
    expect(screen.getByText("0/5")).toBeVisible();
    expect(screen.getByText("Inicie o treino para registrar as séries.")).toBeVisible();

    const dip = screen.getByRole("article", { name: "Parallel bar dip" });
    expect(within(dip).getByText("3 séries")).toBeVisible();
    expect(within(dip).getByText("Descanso: 120s")).toBeVisible();
    const inputs = [...dip.querySelectorAll("input")];
    expect(inputs.length).toBeGreaterThan(0);
    for (const input of inputs) expect(input).toBeDisabled();
    expect(within(dip).getByRole("button", { name: "Adicionar série" })).toBeDisabled();
    expect(within(dip).queryByRole("switch")).toBeNull();
    expect(within(dip).queryByRole("button", { name: "Nota" })).toBeNull();
    expect(within(dip).getByRole("button", { name: "Histórico" })).toBeEnabled();

    expect(screen.getByRole("button", { name: "Iniciar treino" })).toBeVisible();
  });

  it("goes back to the training page when opened from there, and can still start", () => {
    render(
      <TrainingPlanWorkout
        workout={trainingPlanWorkoutFixture()}
        scheduledStart={null}
        startAction={startAction}
        origin="training"
      />,
    );

    expect(screen.getByRole("link", { name: "Voltar aos Treinos" })).toHaveAttribute(
      "href",
      "/training",
    );
    expect(screen.queryByRole("link", { name: "Voltar ao programa" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar treino" }));
    expect(screen.getByRole("combobox", { name: "Aquecimento" })).toHaveValue("pre_t1");
  });

  it("shows the suggested warm-up on demand", () => {
    render(
      <TrainingPlanWorkout
        workout={trainingPlanWorkoutFixture()}
        scheduledStart={null}
        startAction={startAction}
      />,
    );

    expect(screen.queryByRole("article", { name: "Arm circles" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Aquecimento" }));
    expect(screen.getByRole("article", { name: "Arm circles" })).toBeVisible();
  });

  it("opens today's scheduled occurrence to start it", () => {
    render(
      <TrainingPlanWorkout
        workout={trainingPlanWorkoutFixture()}
        scheduledStart={{ activityId: "a b", civilDate: "2026-12-04" as CivilDate }}
        startAction={startAction}
      />,
    );

    expect(screen.getByRole("link", { name: "Iniciar treino" })).toHaveAttribute(
      "href",
      "/workout/activity/a%20b?date=2026-12-04&start=1",
    );
  });

  it.each([
    [
      "a workout of a plan that is not active",
      trainingPlanWorkoutFixture("t1", trainingPlanDetailFixture({ active: false })),
      "Só o programa ativo permite iniciar um treino.",
    ],
    [
      "a warm-up",
      trainingPlanWorkoutFixture("pre_fv"),
      "O aquecimento começa junto com um treino do programa.",
    ],
  ])("offers no start on %s", (_case, workout, notice) => {
    render(
      <TrainingPlanWorkout workout={workout} scheduledStart={null} startAction={startAction} />,
    );

    expect(screen.queryByText("Iniciar treino")).toBeNull();
    expect(screen.getByText(notice)).toBeVisible();
  });
});
