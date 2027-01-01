import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  NutritionPlanListItem,
  DeleteNutritionPlanResult,
  RenameNutritionPlanResult,
} from "@/features/nutrition/application/nutrition-plan.types";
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

function setup(
  plans: readonly NutritionPlanListItem[],
  renamed: RenameNutritionPlanResult["status"] = "saved",
  removed: DeleteNutritionPlanResult["status"] = "saved",
) {
  const actions = {
    rename: vi.fn(async () => ({ status: renamed })),
    activate: vi.fn(async () => ({ status: "saved" as const })),
    remove: vi.fn(async () => ({ status: removed })),
    order: vi.fn(async () => ({ status: "saved" as const })),
  };
  render(<NutritionPlanList plans={plans} actions={actions} />);
  return actions;
}

async function makeActive(name: string) {
  fireEvent.click(screen.getByRole("button", { name: `Mais ações: ${name}` }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Definir como principal" }));
  return screen.findByRole("dialog");
}

function saveName(value: string) {
  fireEvent.click(screen.getByRole("button", { name: /^Renomear / }));
  const field = screen.getByRole("textbox", { name: "Nome do programa" });
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: "Enter" });
}

describe("NutritionPlanList", () => {
  it("makes the plan moved to the top the main one, with the order of the list", async () => {
    const actions = setup([
      plan({ active: true }),
      plan({ planId: "p2", planVersionId: "v2", name: "Férias" }),
    ]);
    fireEvent.keyDown(screen.getByRole("button", { name: "Mover Férias" }), {
      key: "ArrowUp",
      altKey: true,
    });
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Definir como principal" }));
    await waitFor(() =>
      expect(actions.order).toHaveBeenCalledExactlyOnceWith({
        planIds: ["p2", "p1"],
        activate: "v2",
      }),
    );
  });

  it("opens each plan, links Novo programa, and names a plan without a name", () => {
    setup([plan({ active: true }), plan({ planId: "p2", planVersionId: "v2", name: "" })]);
    expect(screen.getByRole("heading", { level: 1, name: "Programas alimentares" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Alimentação" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Novo programa" })).toHaveAttribute(
      "href",
      "/programs/nutrition/new",
    );
    expect(screen.getByRole("link", { name: "Semana comum" })).toHaveAttribute(
      "href",
      "/programs/nutrition/v1",
    );
    expect(screen.getByRole("link", { name: "Programa sem nome" })).toBeVisible();
    expect(screen.getAllByText("1 tipo de dia")).toHaveLength(2);
    expect(screen.getAllByText("2 refeições")).toHaveLength(2);
    expect(screen.getByRole("searchbox", { name: "Buscar programa" })).toBeVisible();
  });

  it("activates the plan after confirmation", async () => {
    const { activate } = setup([
      plan({ active: true, planId: "a", planVersionId: "va", name: "Atual" }),
      plan({}),
    ]);
    const dialog = await makeActive("Semana comum");
    expect(within(dialog).getByText(/“Atual” deixa de ser o programa principal/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Definir como principal" }));
    await waitFor(() => expect(activate).toHaveBeenCalledWith({ planVersionId: "v1" }));
  });

  it("deletes a plan after confirmation and refreshes the list", async () => {
    const { remove } = setup([
      plan({ active: true, planId: "a", planVersionId: "va" }),
      plan({ planId: "b", planVersionId: "vb", name: "Antigo" }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Antigo" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Antigo”?" });
    expect(
      within(dialog).getByText(
        "O programa sai da lista. As refeições já registradas continuam no histórico.",
      ),
    ).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith({ planVersionId: "vb" }));
    await waitFor(() => expect(navigation.refresh).toHaveBeenCalled());
  });

  it("explains the refusal when the plan became active meanwhile", async () => {
    setup([plan({ planId: "b", planVersionId: "vb", name: "Antigo" })], "saved", "active_plan");
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Antigo" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Antigo”?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Defina outro programa como principal",
    );
  });

  it("says what the first active plan becomes", async () => {
    setup([plan({})]);
    expect(await makeActive("Semana comum")).toHaveAccessibleDescription(
      /Ele passa a ser o seu programa alimentar\./,
    );
  });

  it("explains instead of activating an incomplete plan", async () => {
    const { activate } = setup([plan({ activatable: false })]);
    expect(await makeActive("Semana comum")).toHaveAccessibleName(
      "Este programa ainda está incompleto",
    );
    expect(activate).not.toHaveBeenCalled();
  });

  it("renames a plan and refreshes the page", async () => {
    const { rename } = setup([plan({})]);
    saveName("Semana leve");
    await waitFor(() => expect(navigation.refresh).toHaveBeenCalled());
    expect(rename).toHaveBeenCalledWith({ planVersionId: "v1", name: "Semana leve" });
  });

  it.each([
    ["invalid", "Informe um nome com até 80 caracteres."],
    ["not_found", "Este programa não existe mais. Recarregue a página."],
    ["conflict", "Não foi possível salvar. Tente novamente."],
  ] as const)("keeps the field open when the rename is %s", async (status, message) => {
    setup([plan({})], status);
    saveName("Semana leve");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(navigation.refresh).not.toHaveBeenCalled();
  });
});
