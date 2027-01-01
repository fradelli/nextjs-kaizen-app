import { afterEach, describe, expect, it, vi } from "vitest";

import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";
import { TrainingPlanList } from "./training-plan-list";

const navigation = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const strength: TrainingPlanListItemDto = {
  id: "a",
  planId: "training_2026_09_v1",
  name: "Treino de força",
  version: "1.1.0",
  workoutCount: 3,
  active: true,
};
const unnamed: TrainingPlanListItemDto = {
  id: "b",
  planId: "performance_2026_08_v2",
  name: null,
  version: "2.1.0",
  workoutCount: 1,
  active: false,
};

function rename() {
  return vi.fn<TrainingPlanManagementAction>(async () => ({ status: "saved" }));
}

function activate() {
  return vi.fn<TrainingPlanManagementAction>(async () => ({ status: "saved" }));
}

function order() {
  return vi.fn(async () => ({ status: "saved" as const }));
}

function cards() {
  return within(screen.getByRole("list", { name: "Programas de treino" })).getAllByRole("listitem");
}

function editName(card: HTMLElement) {
  fireEvent.click(within(card).getByRole("button", { name: /^Renomear / }));
  return within(card).getByRole("textbox", { name: "Nome do programa" });
}

describe("TrainingPlanList", () => {
  it("makes the program moved to the top the main one, with the order of the list", async () => {
    const orderAction = order();
    render(
      <TrainingPlanList
        plans={[strength, unnamed]}
        actions={{
          rename: rename(),
          activate: activate(),
          remove: activate(),
          order: orderAction,
        }}
      />,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Mover Programa sem nome" }), {
      key: "ArrowUp",
      altKey: true,
    });
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Definir como principal" }));
    await waitFor(() =>
      expect(orderAction).toHaveBeenCalledExactlyOnceWith({
        planIds: [unnamed.planId, strength.planId],
        activate: unnamed.id,
      }),
    );
  });

  it("shows each plan by name with its workout count, the active one marked, and no version", () => {
    render(
      <TrainingPlanList
        plans={[strength, unnamed]}
        actions={{ rename: rename(), activate: activate(), remove: activate(), order: order() }}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Programas" })).toBeVisible();
    const [first, second] = cards();
    expect(within(first!).getByRole("link", { name: "Treino de força" })).toHaveAttribute(
      "href",
      "/programs/a",
    );
    expect(within(first!).getByText("Principal")).toBeVisible();
    expect(within(first!).getByText("3 treinos")).toBeVisible();
    expect(within(second!).getByRole("link", { name: "Programa sem nome" })).toHaveAttribute(
      "href",
      "/programs/b",
    );
    expect(within(second!).queryByText("Principal")).toBeNull();
    expect(screen.queryByText(/training_2026_09_v1|versão|Abrir/)).toBeNull();
  });

  it("deletes a plan from its menu after confirmation and refreshes the list", async () => {
    const removeAction = activate();
    render(
      <TrainingPlanList
        plans={[strength, unnamed]}
        actions={{ rename: rename(), activate: activate(), remove: removeAction, order: order() }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Programa sem nome" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Excluir" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir “Programa sem nome”?" });
    expect(
      within(dialog).getByText(
        "O programa sai da lista. Os treinos já feitos continuam no histórico.",
      ),
    ).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(removeAction).toHaveBeenCalledOnce());
    expect(Object.fromEntries(removeAction.mock.calls[0]![0])).toEqual({ planVersionId: "b" });
    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
  });

  it("creates a card and selects its default name without opening a page", async () => {
    const actions = { rename: rename(), activate: activate(), remove: activate(), order: order() };
    const createPlan = vi.fn(async () => "new-id");
    const view = render(
      <TrainingPlanList plans={[strength]} actions={actions} createPlan={createPlan} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Novo programa" }));
    await waitFor(() => expect(createPlan).toHaveBeenCalledOnce());
    view.rerender(
      <TrainingPlanList
        plans={[strength, { ...unnamed, planId: "new-id", name: "Programa 2" }]}
        actions={actions}
        createPlan={createPlan}
      />,
    );
    const input = await screen.findByDisplayValue<HTMLInputElement>("Programa 2");
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(input.value.length);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByText("Programa 2")).toBeTruthy();
  });

  it("activates a plan from its menu after confirmation", async () => {
    const activateAction = activate();
    render(
      <TrainingPlanList
        plans={[strength, unnamed]}
        actions={{ rename: rename(), activate: activateAction, remove: activate(), order: order() }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Programa sem nome" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Definir como principal" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Definir como principal" }));

    await waitFor(() => expect(activateAction).toHaveBeenCalledOnce());
    expect(Object.fromEntries(activateAction.mock.calls[0]![0])).toEqual({ planVersionId: "b" });
  });

  it("edits the name in place, selected, and saves it with Enter", async () => {
    const renameAction = rename();
    render(
      <TrainingPlanList
        plans={[strength, unnamed]}
        actions={{ rename: renameAction, activate: activate(), remove: activate(), order: order() }}
      />,
    );

    const field = editName(cards()[0]!);
    expect(field).toHaveValue("Treino de força");
    expect(field).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.change(field, { target: { value: "  Força   máxima " } });
    fireEvent.keyDown(field, { key: "Enter" });

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    expect(Object.fromEntries(renameAction.mock.calls[0]![0])).toEqual({
      planVersionId: "a",
      name: "Força máxima",
    });
    expect(await screen.findByRole("link", { name: "Força máxima" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Renomear Força máxima" })).toHaveFocus();
  });

  it("saves when the field loses focus", async () => {
    const renameAction = rename();
    render(
      <TrainingPlanList
        plans={[unnamed]}
        actions={{ rename: renameAction, activate: activate(), remove: activate(), order: order() }}
      />,
    );

    const field = editName(cards()[0]!);
    expect(field).toHaveValue("");
    fireEvent.change(field, { target: { value: "Calistenia" } });
    fireEvent.blur(field);

    await waitFor(() => expect(renameAction).toHaveBeenCalledOnce());
    expect(await screen.findByRole("link", { name: "Calistenia" })).toBeVisible();
  });

  it("gives up with Esc and closes without saving an unchanged name", () => {
    const renameAction = rename();
    render(
      <TrainingPlanList
        plans={[strength]}
        actions={{ rename: renameAction, activate: activate(), remove: activate(), order: order() }}
      />,
    );

    fireEvent.change(editName(cards()[0]!), { target: { value: "Outro" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.getByRole("link", { name: "Treino de força" })).toBeVisible();

    fireEvent.keyDown(editName(cards()[0]!), { key: "Enter" });
    expect(screen.getByRole("link", { name: "Treino de força" })).toBeVisible();
    expect(renameAction).not.toHaveBeenCalled();
  });

  it("keeps the field open with the error when the name is rejected", async () => {
    const renameAction = vi.fn<TrainingPlanManagementAction>(async () => ({
      status: "invalid",
      field: "name",
    }));
    render(
      <TrainingPlanList
        plans={[unnamed]}
        actions={{ rename: renameAction, activate: activate(), remove: activate(), order: order() }}
      />,
    );

    const field = editName(cards()[0]!);
    fireEvent.change(field, { target: { value: "Calistenia" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Informe um nome com até 80 caracteres.",
    );
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(navigation.refresh).not.toHaveBeenCalled();
  });

  it("shows the empty state when there is no plan", () => {
    render(
      <TrainingPlanList
        plans={[]}
        actions={{ rename: rename(), activate: activate(), remove: activate(), order: order() }}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Você ainda não tem um programa de treino" }),
    ).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
