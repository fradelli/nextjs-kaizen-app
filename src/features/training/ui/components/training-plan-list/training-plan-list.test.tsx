import { afterEach, describe, expect, it } from "vitest";

import { cleanup, render, screen, within } from "../../../../../../tests/support/render-localized";
import { TrainingPlanList } from "./training-plan-list";

afterEach(cleanup);

describe("TrainingPlanList", () => {
  it("lists each plan with version, workout count, state, and an open link, active first", () => {
    render(
      <TrainingPlanList
        plans={[
          {
            id: "a",
            planId: "training_2026_09_v1",
            version: "1.1.0",
            workoutCount: 3,
            active: true,
          },
          {
            id: "b",
            planId: "training_2026_09_v1",
            version: "1.0.0",
            workoutCount: 1,
            active: false,
          },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Planos" })).toBeVisible();
    const items = within(screen.getByRole("list", { name: "Planos de treino" })).getAllByRole(
      "listitem",
    );
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText("Ativo")).toBeVisible();
    expect(within(items[0]!).getByText("versão 1.1.0 · 3 treinos")).toBeVisible();
    expect(
      within(items[0]!).getByRole("link", { name: "Abrir training_2026_09_v1, versão 1.1.0" }),
    ).toHaveAttribute("href", "/plans/a");
    expect(within(items[1]!).getByText("Disponível")).toBeVisible();
    expect(within(items[1]!).getByText("versão 1.0.0 · 1 treino")).toBeVisible();
    expect(within(items[1]!).getByRole("link", { name: /versão 1\.0\.0/ })).toHaveAttribute(
      "href",
      "/plans/b",
    );
  });

  it("shows the empty state with no create action when there is no plan", () => {
    render(<TrainingPlanList plans={[]} />);

    expect(screen.getByRole("heading", { level: 2, name: "Nenhum plano" })).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
