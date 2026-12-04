import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";

import type {
  AvailablePublicTrainingPlanDto,
  PublicTrainingExerciseDto,
} from "@/features/training/application/training-dto";
import en from "../../../../../../messages/en.json";
import { cleanup, render, screen, within } from "../../../../../../tests/support/render-localized";
import { TrainingPlanView } from "./training-plan-view";

afterEach(cleanup);

function exercise(
  overrides: Partial<PublicTrainingExerciseDto> &
    Pick<PublicTrainingExerciseDto, "prescriptionId" | "name">,
): PublicTrainingExerciseDto {
  return {
    exerciseId: overrides.prescriptionId,
    ordinal: 1,
    prescribedSets: 3,
    prescribedText: "8-10",
    blockLabel: null,
    block: null,
    restSeconds: null,
    priorityLevel: null,
    notes: null,
    dose: {
      sourceText: "8-10",
      minimum: 8,
      maximum: 10,
      unit: "repetitions",
      scope: "set",
      qualifier: null,
    },
    measurementType: "repetitions",
    loadApplicable: false,
    loadUnit: null,
    instructions: [],
    cues: [],
    risks: null,
    ...overrides,
  };
}

const plan: AvailablePublicTrainingPlanDto = {
  status: "available",
  planId: "training_2026_09_v1",
  version: "1.1.0",
  sourceStatus: "active",
  sessions: [
    {
      sessionId: "t1",
      name: "Push Workout",
      targetDurationMinutes: 40,
      shortDurationMinutes: null,
      intensity: "moderate",
      notes: "Target duration includes warmup.",
      assignmentRole: "main",
      compatiblePreparationSessionIds: ["pre_t1"],
      exercises: [
        exercise({
          prescriptionId: "t1-dip",
          name: "Parallel bar dip",
          ordinal: 1,
          prescribedSets: 3,
          prescribedText: "10-12_repetitions",
          restSeconds: 120,
          notes: "Approximately 2 repetitions in reserve.",
        }),
        exercise({
          prescriptionId: "t1-decline",
          name: "Decline push-up",
          ordinal: 2,
          prescribedSets: 2,
          prescribedText: "10-12",
          blockLabel: "Bloco 1B",
          block: { mode: "alternating", ordinal: 1, position: 2 },
          restSeconds: 90,
        }),
      ],
    },
    {
      sessionId: "pre_t1",
      name: "Push Warmup",
      targetDurationMinutes: 8,
      shortDurationMinutes: null,
      intensity: null,
      notes: null,
      assignmentRole: "preparation",
      compatiblePreparationSessionIds: [],
      exercises: [
        exercise({
          prescriptionId: "pre_t1-circles",
          name: "Arm circles",
          prescribedSets: 1,
          prescribedText: "8_each_side",
        }),
      ],
    },
  ],
};

describe("TrainingPlanView", () => {
  it("shows the active plan with every workout and exercise in plan order", () => {
    render(<TrainingPlanView plan={plan} />);

    const page = screen.getByRole("region", { name: "Planos" });
    expect(within(page).getByRole("heading", { level: 1, name: "Planos" })).toBeVisible();
    expect(within(page).getByText("Plano ativo: training_2026_09_v1 · versão 1.1.0")).toBeVisible();
    expect(
      within(page)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Push Workout", "Push Warmup"]);
    expect(
      within(page)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Parallel bar dip", "Decline push up", "Arm circles"]);

    const workout = screen.getByRole("article", { name: "Push Workout" });
    expect(within(workout).getByText("40 min planejados")).toBeVisible();
    expect(within(workout).getByText("Intensidade: moderate")).toBeVisible();
    expect(within(workout).getByText("Target duration includes warmup.")).toBeVisible();
    expect(within(workout).queryByText("Aquecimento")).not.toBeInTheDocument();

    const dip = screen.getByRole("article", { name: "Parallel bar dip" });
    expect(within(dip).getByText("3 séries")).toBeVisible();
    expect(within(dip).getByText("10-12 repetitions")).toBeVisible();
    expect(within(dip).getByText("Descanso: 120s")).toBeVisible();
    expect(within(dip).getByText("Approximately 2 repetitions in reserve.")).toBeVisible();
    expect(within(dip).queryByText("Bloco", { exact: false, selector: "dd" })).toBeNull();

    const decline = screen.getByRole("article", { name: "Decline push up" });
    expect(within(decline).getByText("Bloco 1B")).toBeVisible();
    expect(within(decline).getByText("2 séries")).toBeVisible();
    expect(within(decline).getByText("Descanso: 90s")).toBeVisible();

    const warmup = screen.getByRole("article", { name: "Push Warmup" });
    expect(within(warmup).getByText("Aquecimento")).toBeVisible();
    expect(within(warmup).getByText("8 min planejados")).toBeVisible();
    expect(within(warmup).queryByText(/Intensidade:/)).toBeNull();
    const circles = within(warmup).getByRole("article", { name: "Arm circles" });
    expect(within(circles).getByText("1 série")).toBeVisible();
    expect(within(circles).getByText("8 each side")).toBeVisible();
    expect(within(circles).queryByText(/Descanso/)).toBeNull();
  });

  it("shows the empty state without plan content when no plan is active", () => {
    render(<TrainingPlanView plan={{ status: "unavailable", reason: "active_plan_not_found" }} />);

    const page = screen.getByRole("region", { name: "Planos" });
    expect(
      within(page).getByRole("heading", { level: 2, name: "Nenhum plano ativo" }),
    ).toBeVisible();
    expect(
      within(page).getByText(
        "Ainda não há um plano de treino ativo. Quando um plano for importado e ativado, seus treinos e exercícios aparecerão aqui.",
      ),
    ).toBeVisible();
    expect(within(page).queryByText(/Plano ativo:/)).toBeNull();
    expect(within(page).queryByRole("article")).toBeNull();
    expect(within(page).queryByRole("list")).toBeNull();
  });

  it.each([
    ["available", plan],
    ["unavailable", { status: "unavailable", reason: "active_plan_not_found" } as const],
  ])("offers no control that changes the plan when %s", (_status, value) => {
    const { container } = render(<TrainingPlanView plan={value} />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(container.querySelector("form")).toBeNull();
  });

  it("follows the resolved locale", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <TrainingPlanView plan={plan} />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Plans" })).toBeVisible();
    expect(screen.getByText("Active plan: training_2026_09_v1 · version 1.1.0")).toBeVisible();
    expect(screen.getByText("Warm-up")).toBeVisible();
    expect(screen.getByText("3 sets")).toBeVisible();
  });
});
