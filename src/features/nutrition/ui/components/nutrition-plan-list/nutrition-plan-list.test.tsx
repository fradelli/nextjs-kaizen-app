import { afterEach, describe, expect, it, vi } from "vitest";

import type { NutritionPlanListItem } from "@/features/nutrition/application/nutrition-plan.types";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import { NutritionPlanList } from "./nutrition-plan-list";

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const plan = (overrides: Partial<NutritionPlanListItem>): NutritionPlanListItem => ({
  planId: "p1",
  planVersionId: "v1",
  name: "Semana comum",
  active: false,
  imported: false,
  dayTypeCount: 1,
  mealCount: 2,
  activatable: true,
  ...overrides,
});

describe("NutritionPlanList", () => {
  it("hides the page title and puts Criar plano in the row of the switch", () => {
    render(<NutritionPlanList plans={[plan({ active: true })]} activate={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Planos alimentares" })).toHaveClass(
      "sr-only",
    );
    const create = screen.getByRole("link", { name: "Criar plano" });
    expect(create).toHaveAttribute("href", "/plans/nutrition/new");
    const nav = screen.getByRole("navigation");
    expect(nav.parentElement).toBe(create.parentElement);
    expect(within(nav).getByRole("link", { name: "Alimentação" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("offers Criar plano in the empty state only", () => {
    render(<NutritionPlanList plans={[]} activate={vi.fn()} />);
    expect(screen.getAllByRole("link", { name: "Criar plano" })).toHaveLength(1);
    expect(screen.getByText("Você ainda não tem um plano alimentar")).toBeVisible();
  });

  it("names each action after its plan and activates after confirmation", async () => {
    const activate = vi.fn(async () => ({ status: "saved" as const }));
    render(
      <NutritionPlanList
        plans={[plan({ active: true, planId: "a", planVersionId: "va", name: "Atual" }), plan({})]}
        activate={activate}
      />,
    );
    expect(screen.getByRole("link", { name: "Editar Semana comum" })).toHaveAttribute(
      "href",
      "/plans/nutrition/v1/edit",
    );
    fireEvent.click(screen.getByRole("button", { name: "Tornar Semana comum o plano ativo" }));
    const dialog = screen.getByRole("dialog", { name: "Tornar “Semana comum” o plano ativo?" });
    expect(within(dialog).getByText(/“Atual” deixa de ser o plano ativo/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tornar ativo" }));
    await waitFor(() => expect(activate).toHaveBeenCalledWith({ planVersionId: "v1" }));
    expect(navigation.refresh).toHaveBeenCalled();
  });

  it("says what the first active plan becomes", () => {
    render(<NutritionPlanList plans={[plan({})]} activate={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Tornar Semana comum o plano ativo" }));
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /Ele passa a ser o seu plano alimentar\./,
    );
  });

  it("explains instead of activating an incomplete plan", () => {
    const activate = vi.fn();
    render(<NutritionPlanList plans={[plan({ activatable: false })]} activate={activate} />);
    fireEvent.click(screen.getByRole("button", { name: "Tornar Semana comum o plano ativo" }));
    expect(screen.getByRole("dialog", { name: "Este plano ainda está incompleto" })).toBeVisible();
    expect(activate).not.toHaveBeenCalled();
  });
});
