import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import en from "../../../../../../messages/en.json";
import { trainingPlanDetailFixture } from "../../../../../../tests/unit/fixtures/training-plan-detail.fixture";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";
import { TrainingPlanView } from "./training-plan-view";

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function actions(): TrainingPlanManagementActions {
  return {
    rename: vi.fn(async () => ({ status: "saved" as const })),
    activate: vi.fn(async () => ({ status: "saved" as const })),
  };
}

const planId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";

describe("TrainingPlanView", () => {
  it("shows the plan name, active state, version, and workout count without technical IDs", () => {
    render(
      <TrainingPlanView
        plan={trainingPlanDetailFixture({ name: "Treino de força" })}
        actions={actions()}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Treino de força" })).toBeVisible();
    expect(screen.getByText("Ativo")).toBeVisible();
    expect(screen.getByText("Versão 1.1.0")).toBeVisible();
    expect(screen.getByText("2 treinos")).toBeVisible();
    expect(screen.getByRole("link", { name: "Planos" })).toHaveAttribute("href", "/plans");
    expect(screen.getByRole("button", { name: "Renomear Treino de força" })).toBeVisible();
    expect(screen.queryByText(/training_2026_09_v1/)).toBeNull();
  });

  it("lists main workouts as lettered cards in plan order, then warm-ups, each opening its page", () => {
    render(<TrainingPlanView plan={trainingPlanDetailFixture()} actions={actions()} />);

    expect(screen.getByRole("heading", { level: 2, name: "Treinos do plano" })).toBeVisible();
    const workouts = within(screen.getByRole("list", { name: "Treinos" })).getAllByRole("listitem");
    expect(workouts.map((workout) => workout.textContent)).toEqual([
      expect.stringMatching(/^APush Workout2 exercícios·Duração planejada:~ 40 min$/),
      expect.stringMatching(/^BPull Workout1 exercício·Duração planejada:~ 45 min$/),
    ]);
    expect(within(workouts[0]!).getByRole("link", { name: "Push Workout" })).toHaveAttribute(
      "href",
      `/plans/${planId}/t1`,
    );
    const warmups = within(
      screen.getByRole("heading", { level: 2, name: "Aquecimentos" }).parentElement!,
    ).getAllByRole("link");
    expect(warmups.map((link) => link.textContent)).toEqual(["Footvolley Warmup", "Push Warmup"]);
  });

  it("offers no workout start, exercise list, or open button on the plan page", () => {
    render(<TrainingPlanView plan={trainingPlanDetailFixture()} actions={actions()} />);

    expect(screen.queryByRole("button", { name: /Iniciar/ })).toBeNull();
    expect(screen.queryByText("Parallel bar dip")).toBeNull();
    expect(screen.queryByText("Abrir")).toBeNull();
    expect(screen.getByRole("button", { name: "Novo treino" })).toBeDisabled();
  });

  it("renames the plan from the edit button", async () => {
    const planActions = actions();
    render(<TrainingPlanView plan={trainingPlanDetailFixture()} actions={planActions} />);

    fireEvent.click(screen.getByRole("button", { name: "Renomear Plano sem nome" }));
    const dialog = await screen.findByRole("dialog", { name: "Renomear plano" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nome do plano" }), {
      target: { value: "Calistenia" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    expect(Object.fromEntries(vi.mocked(planActions.rename).mock.calls[0]![0])).toEqual({
      planVersionId: planId,
      name: "Calistenia",
    });
  });

  it("activates an inactive version from the menu and points to the active one", async () => {
    const planActions = actions();
    render(
      <TrainingPlanView
        plan={trainingPlanDetailFixture({
          id: "older",
          version: "1.0.0",
          active: false,
          name: "Treino de força",
          versions: [
            { id: planId, version: "1.1.0", active: true },
            { id: "older", version: "1.0.0", active: false },
          ],
          activePlan: { id: planId, name: "Treino de força" },
        })}
        actions={planActions}
      />,
    );

    expect(screen.queryByText("Ativo")).toBeNull();
    expect(screen.getByRole("link", { name: "Ver versão ativa (1.1.0)" })).toHaveAttribute(
      "href",
      `/plans/${planId}`,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações do plano" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Tornar ativo" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("“Treino de força” deixa de ser o plano ativo.")).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tornar ativo" }));

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    expect(Object.fromEntries(vi.mocked(planActions.activate).mock.calls[0]![0])).toEqual({
      planVersionId: "older",
    });
  });

  it("does not offer activation on the active version", async () => {
    render(<TrainingPlanView plan={trainingPlanDetailFixture()} actions={actions()} />);

    fireEvent.click(screen.getByRole("button", { name: "Mais ações do plano" }));
    await screen.findByRole("menu");
    expect(screen.queryByRole("menuitem", { name: "Tornar ativo" })).toBeNull();
  });

  it("shows an empty state for a plan without workouts", () => {
    render(
      <TrainingPlanView plan={trainingPlanDetailFixture({ sessions: [] })} actions={actions()} />,
    );

    expect(screen.getByText("Nenhum treino")).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("follows the resolved locale", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <TrainingPlanView plan={trainingPlanDetailFixture()} actions={actions()} />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Unnamed plan" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: "Plan workouts" })).toBeVisible();
    expect(screen.getByText("Version 1.1.0")).toBeVisible();
  });
});
