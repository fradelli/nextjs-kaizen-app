import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  NutritionDay,
  NutritionDayMeal,
} from "@/features/nutrition/domain/nutrition-day.types";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import { NutritionDayPage } from "./nutrition-day-page";

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const breakfast: NutritionDayMeal = {
  mealDefinitionId: "breakfast-def",
  mealId: "breakfast",
  label: "Café da manhã",
  defaultTime: "07:30",
  required: true,
  note: null,
  options: [
    {
      optionDefinitionId: "o1",
      optionId: "bread",
      label: "Pão",
      note: null,
      items: [
        { food: "pão integral", quantity: "1-2", unit: "fatia" },
        { food: "fruta", quantity: null, unit: null },
      ],
    },
    {
      optionDefinitionId: "o2",
      optionId: "yogurt",
      label: "Iogurte",
      note: null,
      items: [{ food: "iogurte", quantity: "1", unit: "pote" }],
    },
    {
      optionDefinitionId: "o3",
      optionId: "tapioca",
      label: "Tapioca",
      note: null,
      items: [{ food: "tapioca", quantity: "80", unit: "g" }],
    },
  ],
  execution: null,
};
const lunch: NutritionDayMeal = {
  ...breakfast,
  mealDefinitionId: "lunch-def",
  mealId: "lunch",
  label: "Almoço",
  defaultTime: null,
  options: [
    {
      optionDefinitionId: "o4",
      optionId: "plate",
      label: "",
      note: null,
      items: [{ food: "arroz", quantity: "4", unit: "colheres de sopa" }],
    },
  ],
};

function ready(overrides: Partial<Extract<NutritionDay, { status: "ready" }>> = {}): NutritionDay {
  return {
    status: "ready",
    civilDate: "2026-12-22",
    today: "2026-12-22",
    plan: { planId: "p", planVersionId: "v", name: "Semana comum" },
    dayTypes: [
      {
        dayTypeDefinitionId: "11111111-1111-4111-8111-111111111111",
        dayTypeId: "training",
        label: "Dia com treino",
      },
      {
        dayTypeDefinitionId: "22222222-2222-4222-8222-222222222222",
        dayTypeId: "rest",
        label: "Dia de descanso",
      },
    ],
    dayType: {
      dayTypeDefinitionId: "11111111-1111-4111-8111-111111111111",
      dayTypeId: "training",
      label: "Dia com treino",
    },
    assignment: { id: "a", revision: 0, frozen: false },
    meals: [breakfast, lunch],
    ...overrides,
  };
}

const actions = () => ({
  chooseDayType: vi.fn(async () => ({ status: "saved" as const, revision: 1 })),
});

describe("NutritionDayPage", () => {
  it("links to Plans with a hidden page title when there is no active plan", () => {
    render(
      <NutritionDayPage
        day={{ status: "no_plan", civilDate: "2026-12-22", today: "2026-12-22" }}
        actions={actions()}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Alimentação" })).toHaveClass("sr-only");
    expect(screen.getByRole("link", { name: "Escolher em Planos" })).toHaveAttribute(
      "href",
      "/plans/nutrition",
    );
  });

  it("titles the page with the active plan and moves between days", () => {
    render(
      <NutritionDayPage
        day={ready({ civilDate: "2026-12-31", today: "2026-12-22" })}
        actions={actions()}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Semana comum" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: /Alimentação|Dieta/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Trocar plano" })).toHaveAttribute(
      "href",
      "/plans/nutrition",
    );
    expect(screen.getByRole("link", { name: "Próximo dia" })).toHaveAttribute(
      "href",
      "/nutrition?date=2027-01-01",
    );
    expect(screen.getByRole("link", { name: "Dia anterior" })).toHaveAttribute(
      "href",
      "/nutrition?date=2026-12-30",
    );
    expect(screen.getByRole("link", { name: "Hoje" })).toHaveAttribute(
      "href",
      "/nutrition?date=2026-12-22",
    );
  });

  it("asks for the day type, shows no meals, and records the choice", async () => {
    const page = actions();
    render(
      <NutritionDayPage
        day={ready({ dayType: null, assignment: null, meals: [] })}
        actions={page}
      />,
    );
    expect(
      screen.getByText("Que tipo de dia é hoje? Escolha para ver as refeições."),
    ).toBeVisible();
    expect(screen.queryByRole("article")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dia de descanso" }));
    await waitFor(() =>
      expect(page.chooseDayType).toHaveBeenCalledWith({
        civilDate: "2026-12-22",
        dayTypeDefinitionId: "22222222-2222-4222-8222-222222222222",
        expectedRevision: null,
      }),
    );
    expect(navigation.refresh).toHaveBeenCalled();
  });

  it("shows one card per meal in order, with a time only when the plan has one", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const cards = screen.getAllByRole("article");
    expect(cards.map((card) => within(card).getByRole("heading").textContent)).toEqual([
      "Café da manhã",
      "Almoço",
    ]);
    expect(within(cards[0]!).getByText(/07:30/)).toBeVisible();
    expect(within(cards[1]!).queryByText(/:\d\d/)).toBeNull();
    expect(screen.queryByText(/kcal|prote|carbo/i)).toBeNull();
  });

  it("fills quantities from the plan as text, starts every food checked, and keeps changes across options", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const card = screen.getAllByRole("article")[0]!;
    const quantity = within(card).getByRole("textbox", { name: "Quantidade de pão integral" });
    expect(quantity).toHaveValue("1-2");
    expect(within(card).getByRole("textbox", { name: "Quantidade de fruta" })).toHaveValue("");
    expect(within(card).getByRole("checkbox", { name: "Comi pão integral" })).toBeChecked();
    fireEvent.change(quantity, { target: { value: "3" } });
    expect(within(card).getByText("Opção 1 de 3")).toBeVisible();
    expect(
      within(card).getByRole("button", { name: "Opção anterior de Café da manhã" }),
    ).toBeDisabled();
    fireEvent.click(within(card).getByRole("button", { name: "Próxima opção de Café da manhã" }));
    expect(within(card).getByText("Opção 2 de 3", { selector: "[aria-live]" })).toBeVisible();
    fireEvent.click(within(card).getByRole("button", { name: "Opção anterior de Café da manhã" }));
    expect(within(card).getByRole("textbox", { name: "Quantidade de pão integral" })).toHaveValue(
      "3",
    );
  });

  it("adds a food for the day only, marked extra and removable", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const card = screen.getAllByRole("article")[1]!;
    fireEvent.click(within(card).getByRole("button", { name: "Adicionar alimento" }));
    const dialog = screen.getByRole("dialog", { name: "Adicionar alimento em Almoço" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Adicionar" }));
    expect(within(dialog).getByText("Escreva o alimento.")).toBeVisible();
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Alimento" }), {
      target: { value: "suco" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Quantidade" }), {
      target: { value: "0,3" },
    });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Unidade" }), {
      target: { value: "L" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Adicionar" }));
    expect(within(card).getByText("a mais")).toBeVisible();
    expect(within(card).getByRole("textbox", { name: "Quantidade de suco" })).toHaveValue("0,3");
    expect(within(card).getByText("L")).toBeVisible();
    fireEvent.click(within(card).getByRole("button", { name: "Remover suco" }));
    expect(within(card).queryByText("suco")).toBeNull();
  });
});
