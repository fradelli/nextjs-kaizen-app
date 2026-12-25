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
  href: "/plans/v1",
  summary: "3 treinos",
};
const unnamed: PlanListItem = {
  ...strength,
  planId: "p2",
  planVersionId: "v2",
  name: null,
  active: false,
  href: "/plans/v2",
  summary: "1 treino",
};

function setup(overrides: Partial<PlanListProps> = {}) {
  const props: PlanListProps = {
    domain: "training",
    title: "Planos",
    listLabel: "Lista",
    emptyTitle: "Nenhum plano",
    emptyDescription: "Vazio",
    icon: null,
    plans: [strength, unnamed],
    nameMaxLength: 80,
    rename: vi.fn(async () => null),
    activate: vi.fn(async () => null),
    remove: vi.fn(async () => null),
    deletionNote: "Os treinos feitos continuam no histórico.",
    ...overrides,
  };
  render(<PlanList {...props} />);
  return props;
}

const cards = () => within(screen.getByRole("list", { name: "Lista" })).getAllByRole("listitem");
const search = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Buscar plano" }), { target: { value } });

async function openMenu(name: string) {
  const trigger = screen.getByRole("button", { name: `Mais ações: ${name}` });
  fireEvent.click(trigger);
  return { trigger, menu: await screen.findByRole("menu") };
}

describe("PlanList", () => {
  it("shows the switch, the hidden title, and each plan with its badge and summary", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Planos" })).toHaveClass("sr-only");
    expect(screen.getByRole("link", { name: "Treino" })).toHaveAttribute("aria-current", "page");
    const [first, second] = cards();
    expect(within(first!).getByRole("link", { name: "Treino de força" })).toHaveAttribute(
      "href",
      "/plans/v1",
    );
    expect(within(first!).getByText("Ativo")).toBeVisible();
    expect(within(first!).getByText("3 treinos")).toBeVisible();
    expect(within(second!).getByRole("link", { name: "Plano sem nome" })).toBeVisible();
    expect(within(second!).queryByText("Ativo")).toBeNull();
  });

  it("filters plans by name, ignoring case and accents", () => {
    setup();
    search("FORCA");
    expect(cards()).toHaveLength(1);
    search("calistenia");
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Nenhum plano com “calistenia”.");
  });

  it("links Novo plano, or shows it as unavailable without an address", () => {
    setup({ newPlanHref: "/new" });
    expect(screen.getByRole("link", { name: "Novo plano" })).toHaveAttribute("href", "/new");
    cleanup();
    setup();
    expect(screen.getByRole("button", { name: "Novo plano" })).toBeDisabled();
  });

  it("keeps the search and Novo plano when there is no plan", () => {
    setup({ plans: [], newPlanHref: "/new" });
    expect(screen.getByRole("heading", { level: 2, name: "Nenhum plano" })).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Novo plano" })).toHaveLength(1);
  });

  it("holds Tornar ativo and Excluir in the menu; the active plan has only Excluir", async () => {
    setup();
    const { menu } = await openMenu("Plano sem nome");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Tornar ativo", "Excluir"]);
    expect(within(menu).getByRole("menuitem", { name: "Excluir" })).not.toHaveAttribute(
      "aria-disabled",
    );
    cleanup();
    setup();
    const active = await openMenu("Treino de força");
    expect(within(active.menu).getAllByRole("menuitem")).toHaveLength(1);
  });

  it("activates after confirmation, naming the plan that stops being active", async () => {
    const { activate } = setup({ activationNote: "Nada muda no histórico." });
    const { menu } = await openMenu("Plano sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Tornar ativo" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Tornar “Plano sem nome” o plano ativo?",
    });
    expect(within(dialog).getByText(/“Treino de força” deixa de ser o plano ativo/)).toBeVisible();
    expect(within(dialog).getByText(/Nada muda no histórico/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tornar ativo" }));
    await waitFor(() => expect(activate).toHaveBeenCalledWith(unnamed));
  });

  it("explains instead of activating a blocked plan and returns focus to the menu", async () => {
    const { activate } = setup({
      activationBlock: () => ({ title: "Incompleto", description: "Falta uma refeição." }),
    });
    const { trigger, menu } = await openMenu("Plano sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Tornar ativo" }));
    const dialog = await screen.findByRole("dialog", { name: "Incompleto" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(activate).not.toHaveBeenCalled();
  });

  it("renames in place and shows the error of a failed rename", async () => {
    const rename = vi.fn(async () => "Não foi possível salvar.");
    setup({ rename });
    fireEvent.click(screen.getByRole("button", { name: "Renomear Treino de força" }));
    const field = screen.getByRole("textbox", { name: "Nome do plano" });
    fireEvent.change(field, { target: { value: "Força" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar.");
    expect(rename).toHaveBeenCalledWith(strength, "Força");
  });

  it("deletes after confirmation, says what the history keeps, and moves the focus to the search", async () => {
    const { remove } = setup();
    const { menu } = await openMenu("Plano sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Plano sem nome”?" });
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
      expect(screen.getByRole("searchbox", { name: "Buscar plano" })).toHaveFocus(),
    );
  });

  it("keeps the dialog open with the error of a failed deletion, and cancels back to the menu", async () => {
    const remove = vi.fn(async () => "Não foi possível excluir.");
    setup({ remove });
    const { trigger, menu } = await openMenu("Plano sem nome");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Plano sem nome”?" });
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
      name: "O plano ativo não pode ser excluído",
    });
    expect(
      within(dialog).getByText("Torne outro plano ativo antes de excluir este."),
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
