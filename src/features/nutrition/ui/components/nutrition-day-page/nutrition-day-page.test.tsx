import { afterEach, describe, expect, it, vi } from "vitest";

import type { RecordNutritionMealResult } from "@/features/nutrition/application/record-nutrition-meal";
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
  recordMeal: vi.fn<(input: unknown) => Promise<RecordNutritionMealResult>>(async () => ({
    status: "saved" as const,
    revision: 0,
    mealStatus: "followed_different" as const,
  })),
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
    expect(screen.getByRole("link", { name: "Escolher em Programas" })).toHaveAttribute(
      "href",
      "/programs/nutrition",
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
    expect(screen.getByRole("link", { name: "Trocar programa" })).toHaveAttribute(
      "href",
      "/programs/nutrition",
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

  const meal = (name: string) => screen.getByRole("region", { name });
  const options = (name: string) => screen.getByRole("region", { name: `Opções de ${name}` });

  it("shows one section per meal in order, one card per option, and a time only when the plan has one", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const sections = screen.getAllByRole("region", { name: /^(Café da manhã|Almoço)$/ });
    expect(sections.map((section) => section.getAttribute("aria-label"))).toEqual([
      "Café da manhã",
      "Almoço",
    ]);
    const breakfastCards = within(sections[0]!).getAllByRole("article");
    expect(breakfastCards).toHaveLength(3);
    expect(within(breakfastCards[0]!).getByText("07:30 · A concluir")).toBeVisible();
    expect(within(breakfastCards[0]!).getByText("Pão · Opção 1 de 3 · padrão")).toBeVisible();
    // One option is a single card, not a carousel.
    expect(within(sections[1]!).getAllByRole("article")).toHaveLength(1);
    expect(screen.queryByRole("region", { name: "Opções de Almoço" })).toBeNull();
    expect(within(sections[1]!).queryByText(/:\d\d/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Próxima opção|Opção anterior/ })).toBeNull();
    expect(screen.queryByText(/kcal|prote|carbo/i)).toBeNull();
  });

  it("shows the unit under the food, names the input with both, and keeps changes across options", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const card = within(meal("Café da manhã")).getAllByRole("article")[0]!;
    const quantity = within(card).getByRole("textbox", {
      name: "Quantidade de pão integral, em fatia",
    });
    expect(quantity).toHaveValue("1-2");
    expect(within(card).getByText("fatia", { selector: "p" })).toBeVisible();
    // A food without a unit has no empty line.
    const fruit = within(card).getByText("fruta", { selector: "p" });
    expect(fruit.nextElementSibling).toBeNull();
    expect(within(card).getByRole("textbox", { name: "Quantidade de fruta" })).toHaveValue("");
    expect(within(card).getByRole("checkbox", { name: "Comi pão integral" })).toBeChecked();
    fireEvent.change(quantity, { target: { value: "3" } });
    const carousel = options("Café da manhã");
    fireEvent.keyDown(carousel, { key: "ArrowRight" });
    expect(within(carousel).getAllByRole("group")[1]).not.toHaveAttribute("inert");
    expect(within(carousel).getAllByRole("group")[0]).toHaveAttribute("inert");
    fireEvent.keyDown(carousel, { key: "ArrowLeft" });
    expect(
      within(card).getByRole("textbox", { name: "Quantidade de pão integral, em fatia" }),
    ).toHaveValue("3");
  });

  it("moves one card with a short mouse drag, and never from a field", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const carousel = options("Café da manhã");
    const slides = within(carousel).getAllByRole("group");
    // jsdom has no layout or pointer capture.
    slides.forEach((slide, index) =>
      Object.defineProperty(slide, "offsetLeft", { value: index * 700 }),
    );
    Object.assign(carousel, {
      setPointerCapture: vi.fn(),
      releasePointerCapture: vi.fn(),
      scrollTo: vi.fn(),
    });
    const drag = (target: Element, distance: number) => {
      const mouse = { pointerType: "mouse", button: 0, pointerId: 1 };
      fireEvent.pointerDown(target, { ...mouse, clientX: 300 });
      fireEvent.pointerMove(target, { ...mouse, clientX: 300 - distance });
      fireEvent.pointerUp(target, { ...mouse, clientX: 300 - distance });
    };
    drag(within(slides[0]!).getAllByRole("textbox")[0]!, 120);
    expect(slides[0]).not.toHaveAttribute("inert");
    drag(slides[0]!, 20);
    expect(slides[0]).not.toHaveAttribute("inert");
    carousel.scrollLeft = 0;
    drag(slides[0]!, 120);
    expect(slides[1]).not.toHaveAttribute("inert");
  });

  it("adds a food for the day only, marked extra and removable", () => {
    render(<NutritionDayPage day={ready()} actions={actions()} />);
    const card = within(meal("Almoço")).getByRole("article");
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
    expect(within(card).getByRole("textbox", { name: "Quantidade de suco, em L" })).toHaveValue(
      "0,3",
    );
    expect(within(card).getByText("L", { selector: "p" })).toBeVisible();
    fireEvent.click(within(card).getByRole("button", { name: "Remover suco" }));
    expect(within(card).queryByText("suco")).toBeNull();
  });

  it("concludes a meal with only the option on screen and nothing before the switch", async () => {
    const page = actions();
    render(<NutritionDayPage day={ready()} actions={page} />);
    const cards = within(meal("Café da manhã")).getAllByRole("article");
    fireEvent.click(within(cards[0]!).getByRole("checkbox", { name: "Comi fruta" }));
    fireEvent.keyDown(options("Café da manhã"), { key: "ArrowRight" });
    expect(page.recordMeal).not.toHaveBeenCalled();
    fireEvent.click(within(cards[1]!).getByRole("switch", { name: "Concluir Café da manhã" }));
    await waitFor(() => expect(page.recordMeal).toHaveBeenCalledTimes(1));
    expect(page.recordMeal.mock.calls[0]![0]).toMatchObject({
      action: "conclude",
      civilDate: "2026-12-22",
      planVersionId: "v",
      mealDefinitionId: "breakfast-def",
      optionDefinitionId: "o2",
      expectedRevision: null,
      items: [{ food: "iogurte", quantity: "1", unit: "pote", eaten: true, extra: false }],
    });
    expect(navigation.refresh).toHaveBeenCalled();
  });

  it("keeps what was typed when the save fails", async () => {
    const page = actions();
    page.recordMeal.mockRejectedValueOnce(new Error("offline"));
    render(<NutritionDayPage day={ready()} actions={page} />);
    const card = within(meal("Almoço")).getByRole("article");
    const name = "Quantidade de arroz, em colheres de sopa";
    fireEvent.change(within(card).getByRole("textbox", { name }), { target: { value: "6" } });
    fireEvent.click(within(card).getByRole("switch", { name: "Concluir Almoço" }));
    expect(await within(card).findByRole("alert")).toHaveTextContent("continua aqui");
    expect(within(card).getByRole("textbox", { name })).toHaveValue("6");
  });

  it.each([
    ["followed_different", "sanduíche e suco"],
    ["skipped", null],
  ] as const)("never shows plan foods as eaten for an earlier %s record", (status, description) => {
    const earlier: NutritionDayMeal = {
      ...breakfast,
      execution: {
        id: "e",
        status,
        optionDefinitionId: null,
        chosenOptionDefinitionId: null,
        items: null,
        alternativeDescription: description,
        comment: null,
        revision: 0,
      },
    };
    render(<NutritionDayPage day={ready({ meals: [earlier] })} actions={actions()} />);
    const card = within(meal("Café da manhã")).getAllByRole("article")[0]!;
    expect(within(card).queryByText(/pão integral/)).toBeNull();
    expect(within(card).queryByRole("list")).toBeNull();
    if (description) expect(within(card).getByText(description)).toBeVisible();
  });

  it("shows a recorded meal with its option and lets it be reopened", async () => {
    const page = actions();
    const recorded: NutritionDayMeal = {
      ...breakfast,
      execution: {
        id: "e",
        status: "followed_different",
        optionDefinitionId: null,
        chosenOptionDefinitionId: "o3",
        items: [
          { food: "tapioca", quantity: "80", unit: "g", eaten: true, extra: false },
          { food: "suco", quantity: "200", unit: "ml", eaten: true, extra: true },
        ],
        alternativeDescription: "tapioca 80 g; suco 200 ml",
        comment: "com pressa",
        revision: 2,
      },
    };
    render(
      <NutritionDayPage
        day={ready({ meals: [recorded], assignment: { id: "a", revision: 0, frozen: true } })}
        actions={page}
      />,
    );
    const cards = within(meal("Café da manhã")).getAllByRole("article");
    const card = cards[2]!;
    expect(within(card).getByText("Tapioca · Opção 3 de 3")).toBeVisible();
    // The other options stay visible but locked until this one is reopened.
    for (const other of [cards[0]!, cards[1]!]) {
      expect(within(other).getByText(/Reabra-a para usar esta/)).toBeVisible();
      expect(within(other).getByRole("switch", { name: "Concluir Café da manhã" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      expect(within(other).getAllByRole("textbox")[0]).toBeDisabled();
      expect(within(other).queryByRole("button", { name: "Adicionar alimento" })).toBeNull();
    }
    expect(within(card).getByText(/suco 200 ml/)).toBeVisible();
    expect(within(card).getByText("com pressa")).toBeVisible();
    expect(screen.getByText(/já tem refeições registradas/)).toBeVisible();
    fireEvent.click(within(card).getByRole("switch", { name: "Reabrir Café da manhã" }));
    await waitFor(() =>
      expect(page.recordMeal.mock.calls[0]![0]).toMatchObject({
        action: "reopen",
        expectedRevision: 2,
      }),
    );
  });
});
