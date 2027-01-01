import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../tests/support/render-localized";
import { PlanList } from "./plan-list";
import type { PlanListItem, PlanListProps } from "./plan-list.types";

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const strength: PlanListItem = {
  planId: "p1",
  planVersionId: "v1",
  name: "Treino de força",
  active: true,
  href: "/programs/v1",
  facts: { workouts: 3 },
};
const unnamed: PlanListItem = {
  ...strength,
  planId: "p2",
  planVersionId: "v2",
  name: null,
  active: false,
  href: "/programs/v2",
  facts: { workouts: 1 },
};

function setup(overrides: Partial<PlanListProps> = {}) {
  const props: PlanListProps = {
    domain: "training",
    title: "Programas",
    listLabel: "Lista",
    emptyTitle: "Nenhum programa",
    emptyDescription: "Vazio",
    plans: [strength, unnamed],
    nameMaxLength: 80,
    rename: vi.fn(async () => null),
    activate: vi.fn(async () => null),
    remove: vi.fn(async () => null),
    reorder: vi.fn(async () => null),
    deletionNote: "Os treinos feitos continuam no histórico.",
    ...overrides,
  };
  render(<PlanList {...props} />);
  return props;
}

const cards = () => within(screen.getByRole("list", { name: "Lista" })).getAllByRole("listitem");
const search = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Buscar programa" }), {
    target: { value },
  });

async function openMenu(name: string) {
  const trigger = screen.getByRole("button", { name: `Mais ações: ${name}` });
  fireEvent.click(trigger);
  return { trigger, menu: await screen.findByRole("menu") };
}

describe("PlanList", () => {
  it("shows the switch, the hidden title, and each plan with its badge and summary", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Programas" })).toHaveClass("sr-only");
    expect(screen.getByRole("link", { name: "Treino" })).toHaveAttribute("aria-current", "page");
    const [first, second] = cards();
    expect(within(first!).getByRole("link", { name: "Treino de força" })).toHaveAttribute(
      "href",
      "/programs/v1",
    );
    expect(within(first!).getByText("Principal")).toBeVisible();
    expect(within(first!).getByText("3 treinos")).toBeVisible();
    expect(within(second!).getByRole("link", { name: "Programa sem nome" })).toBeVisible();
    expect(within(second!).queryByText("Principal")).toBeNull();
  });

  it("filters plans by name, ignoring case and accents", () => {
    setup();
    search("FORCA");
    expect(cards()).toHaveLength(1);
    search("calistenia");
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Nenhum programa com “calistenia”.");
  });

  it("links Novo programa, or shows it as unavailable without an address", () => {
    setup({ newPlanHref: "/new" });
    expect(screen.getByRole("link", { name: "Novo programa" })).toHaveAttribute("href", "/new");
    cleanup();
    setup();
    expect(screen.getByRole("button", { name: "Novo programa" })).toBeDisabled();
  });

  it("keeps the search and Novo programa when there is no plan", () => {
    setup({ plans: [], newPlanHref: "/new" });
    expect(screen.getByRole("heading", { level: 2, name: "Nenhum programa" })).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Novo programa" })).toHaveLength(1);
  });

  it("holds Definir como principal and Excluir in the menu; the active plan has only Excluir", async () => {
    setup();
    const { menu } = await openMenu("Programa sem nome");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Definir como principal", "Mover para cima", "Mover para baixo", "Excluir"]);
    expect(within(menu).getByRole("menuitem", { name: "Excluir" })).not.toHaveAttribute(
      "aria-disabled",
    );
    cleanup();
    setup();
    const active = await openMenu("Treino de força");
    expect(
      within(active.menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Mover para cima", "Mover para baixo", "Excluir"]);
  });

  it("activates after confirmation, naming the plan that stops being active", async () => {
    const { activate } = setup({ activationNote: "Nada muda no histórico." });
    const { menu } = await openMenu("Programa sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Definir como principal" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Tornar “Programa sem nome” o programa principal?",
    });
    expect(
      within(dialog).getByText(/“Treino de força” deixa de ser o programa principal/),
    ).toBeVisible();
    expect(within(dialog).getByText(/Nada muda no histórico/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Definir como principal" }));
    await waitFor(() => expect(activate).toHaveBeenCalledWith(unnamed));
  });

  const third: PlanListItem = { ...unnamed, planId: "p3", planVersionId: "v3", name: "Terceiro" };
  const names = () => cards().map((card) => card.ariaLabel);
  const moveUp = (name: string) =>
    fireEvent.keyDown(screen.getByRole("button", { name: `Mover ${name}` }), {
      key: "ArrowUp",
      altKey: true,
    });

  it("saves the order at once, without a question, while the top stays", async () => {
    const { reorder } = setup({ plans: [strength, unnamed, third] });
    moveUp("Terceiro");
    expect(names()).toEqual(["Treino de força", "Terceiro", "Programa sem nome"]);
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(reorder).toHaveBeenCalledExactlyOnceWith(["p1", "p3", "p2"], null));
  });

  it("makes the plan moved to the top the active one, with its order, after a confirmation", async () => {
    const { reorder, activate } = setup();
    moveUp("Programa sem nome");
    const dialog = await screen.findByRole("dialog", {
      name: "Tornar “Programa sem nome” o programa principal?",
    });
    expect(
      within(dialog).getByText(/“Treino de força” deixa de ser o programa principal/),
    ).toBeVisible();
    expect(reorder).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Definir como principal" }));
    await waitFor(() => expect(reorder).toHaveBeenCalledExactlyOnceWith(["p2", "p1"], unnamed));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(names()).toEqual(["Programa sem nome", "Treino de força"]);
    expect(activate).not.toHaveBeenCalled();
  });

  it("puts the card back when the change of the active plan is given up or blocked", async () => {
    const { reorder } = setup();
    moveUp("Programa sem nome");
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(names()).toEqual(["Treino de força", "Programa sem nome"]));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Mover Programa sem nome" })).toHaveFocus(),
    );
    cleanup();
    setup({ activationBlock: () => ({ title: "Incompleto", description: "Falta uma refeição." }) });
    moveUp("Programa sem nome");
    const dialog = await screen.findByRole("dialog", { name: "Incompleto" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(names()).toEqual(["Treino de força", "Programa sem nome"]));
    expect(reorder).not.toHaveBeenCalled();
  });

  it("puts the card back and says why when the order is not saved", async () => {
    setup({
      plans: [strength, unnamed, third],
      reorder: vi.fn(async () => "Não foi possível salvar."),
    });
    moveUp("Terceiro");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar.");
    expect(names()).toEqual(["Treino de força", "Programa sem nome", "Terceiro"]);
  });

  it("does not order the part of the list that a search shows", () => {
    setup();
    search("força");
    expect(screen.getByRole("button", { name: "Mover Treino de força" })).toBeDisabled();
  });

  it("explains instead of activating a blocked plan and returns focus to the menu", async () => {
    const { activate } = setup({
      activationBlock: () => ({ title: "Incompleto", description: "Falta uma refeição." }),
    });
    const { trigger, menu } = await openMenu("Programa sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Definir como principal" }));
    const dialog = await screen.findByRole("dialog", { name: "Incompleto" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(activate).not.toHaveBeenCalled();
  });

  it("renames in place and shows the error of a failed rename", async () => {
    const rename = vi.fn(async () => "Não foi possível salvar.");
    setup({ rename });
    fireEvent.click(screen.getByRole("button", { name: "Renomear Treino de força" }));
    const field = screen.getByRole("textbox", { name: "Nome do programa" });
    fireEvent.change(field, { target: { value: "Força" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar.");
    expect(rename).toHaveBeenCalledWith(strength, "Força");
  });

  it("deletes after confirmation, says what the history keeps, and moves the focus to the search", async () => {
    const { remove } = setup();
    const { menu } = await openMenu("Programa sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Programa sem nome”?" });
    expect(within(dialog).getByText("Os treinos feitos continuam no histórico.")).toBeVisible();
    // The safe answer comes first and has the focus.
    const buttons = within(dialog).getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toHaveAccessibleName("Cancelar");
    expect(buttons[1]).toHaveAccessibleName("Excluir");
    await waitFor(() => expect(buttons[0]).toHaveFocus());
    fireEvent.click(buttons[1]!);
    await waitFor(() => expect(remove).toHaveBeenCalledWith(unnamed));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole("searchbox", { name: "Buscar programa" })).toHaveFocus(),
    );
  });

  it("keeps the dialog open with the error of a failed deletion, and cancels back to the menu", async () => {
    const remove = vi.fn(async () => "Não foi possível excluir.");
    setup({ remove });
    const { trigger, menu } = await openMenu("Programa sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Programa sem nome”?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Não foi possível excluir.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("explains that the active plan is not deleted, without asking to delete it", async () => {
    const { remove } = setup();
    const { trigger, menu } = await openMenu("Treino de força");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", {
      name: "O programa principal não pode ser excluído",
    });
    expect(
      within(dialog).getByText("Defina outro programa como principal antes de excluir este."),
    ).toBeVisible();
    expect(
      within(dialog)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Fechar"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(remove).not.toHaveBeenCalled();
  });
});
