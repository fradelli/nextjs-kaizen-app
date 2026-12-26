import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  NutritionPlanCompositionSnapshot,
  SaveNutritionPlanResult,
} from "@/features/nutrition/application/nutrition-plan.types";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import { NutritionPlanEditor } from "./nutrition-plan-editor";

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const existing: NutritionPlanCompositionSnapshot = {
  planId: "p1",
  planVersionId: "v1",
  revision: 2,
  active: true,
  imported: false,
  composition: {
    name: "Semana comum",
    dayTypes: [
      {
        id: "training",
        label: "Dia com treino",
        minimumKcal: null,
        maximumKcal: null,
        note: null,
        mealIds: ["breakfast"],
      },
    ],
    meals: [
      {
        id: "breakfast",
        label: "Café da manhã",
        defaultTime: null,
        required: true,
        note: null,
        options: [
          {
            id: "bread",
            label: "Pão",
            note: null,
            items: [{ food: "pão", quantity: "1-2", unit: "fatia" }],
          },
        ],
      },
    ],
  },
};

const saveMock = () =>
  vi.fn<(input: unknown) => Promise<SaveNutritionPlanResult>>(
    async () =>
      ({
        status: "saved",
        planId: "p1",
        planVersionId: "v9",
        revision: 3,
      }) as SaveNutritionPlanResult,
  );

describe("NutritionPlanEditor", { timeout: 30_000 }, () => {
  it("refuses a plan without a name and focuses the field", async () => {
    const save = saveMock();
    render(<NutritionPlanEditor plan={null} save={save} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Novo programa alimentar" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Salvar programa" }));
    expect(await screen.findByText("Preencha este campo.")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Revise os campos destacados.");
    expect(save).not.toHaveBeenCalled();
  });

  it("saves the whole plan with the revision and opens the saved version", async () => {
    const save = saveMock();
    render(<NutritionPlanEditor plan={existing} save={save} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome do programa" }), {
      target: { value: "Semana nova" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar programa" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]![0]).toMatchObject({
      planId: "p1",
      expectedRevision: 2,
      composition: { name: "Semana nova" },
    });
    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/programs/nutrition/v9"));
  });

  it("keeps what was typed on a conflict and saves again on request", async () => {
    const save = saveMock();
    save.mockResolvedValueOnce({
      status: "conflict",
      currentRevision: 5,
    } as SaveNutritionPlanResult);
    render(<NutritionPlanEditor plan={existing} save={save} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome do programa" }), {
      target: { value: "Minha versão" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar programa" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Este programa mudou desde que você abriu");
    expect(screen.getByRole("textbox", { name: "Nome do programa" })).toHaveValue("Minha versão");
    fireEvent.click(within(alert).getByRole("button", { name: "Manter minhas alterações" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1]![0]).toMatchObject({ expectedRevision: 5 });
  });

  it("asks before leaving with unsaved changes", () => {
    render(<NutritionPlanEditor plan={existing} save={saveMock()} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome do programa" }), {
      target: { value: "Outro" },
    });
    fireEvent.click(screen.getByRole("link", { name: "Programas alimentares" }));
    const dialog = screen.getByRole("dialog", { name: "Sair sem salvar?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Continuar editando" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(navigation.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Programas alimentares" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Sair sem salvar" }),
    );
    expect(navigation.push).toHaveBeenCalledWith("/programs/nutrition");
  });

  it("names the remove and order buttons and confirms a removal", () => {
    render(<NutritionPlanEditor plan={existing} save={saveMock()} />);
    fireEvent.click(screen.getByRole("button", { name: "Remover Dia com treino" }));
    const dialog = screen.getByRole("dialog", { name: "Remover “Dia com treino”?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remover" }));
    expect(screen.queryByDisplayValue("Dia com treino")).toBeNull();
  });

  it("keeps the save bar above the phone navigation", () => {
    render(<NutritionPlanEditor plan={existing} save={saveMock()} />);
    const bar = screen
      .getByRole("button", { name: "Salvar programa" })
      .closest("[class*='bottom']");
    expect(bar?.className).toContain("max-md:bottom-(--kaizen-mobile-nav-height)");
  });
});
