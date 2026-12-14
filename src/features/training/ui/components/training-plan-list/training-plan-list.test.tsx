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
import { TrainingPlanList } from "./training-plan-list";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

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

function actions(): TrainingPlanManagementActions {
  return {
    rename: vi.fn(async () => ({ status: "saved" as const })),
    activate: vi.fn(async () => ({ status: "saved" as const })),
  };
}

function cards() {
  return within(screen.getByRole("list", { name: "Planos de treino" })).getAllByRole("listitem");
}

async function openMenu(card: HTMLElement) {
  fireEvent.click(within(card).getByRole("button", { name: /^Ações de/ }));
  return screen.findByRole("menu");
}

describe("TrainingPlanList", () => {
  it("shows each plan by name with its workout count, the active one marked, and no version", () => {
    render(<TrainingPlanList plans={[strength, unnamed]} actions={actions()} />);

    expect(screen.getByRole("heading", { level: 1, name: "Planos" })).toBeVisible();
    const [first, second] = cards();
    expect(within(first!).getByRole("link", { name: "Treino de força" })).toHaveAttribute(
      "href",
      "/plans/a",
    );
    expect(within(first!).getByText("Ativo")).toBeVisible();
    expect(within(first!).getByText("3 treinos")).toBeVisible();
    expect(within(second!).getByRole("link", { name: "Plano sem nome" })).toHaveAttribute(
      "href",
      "/plans/b",
    );
    expect(within(second!).queryByText("Ativo")).toBeNull();
    expect(screen.queryByText(/training_2026_09_v1|versão|Abrir/)).toBeNull();
  });

  it("filters plans by name, ignoring case and accents", () => {
    render(<TrainingPlanList plans={[strength, unnamed]} actions={actions()} />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar plano" }), {
      target: { value: "FORCA" },
    });
    expect(cards()).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Treino de força" })).toBeVisible();

    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar plano" }), {
      target: { value: "calistenia" },
    });
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Nenhum plano com “calistenia”.");
  });

  it("keeps creating plans unavailable until the editor exists", () => {
    render(<TrainingPlanList plans={[strength]} actions={actions()} />);

    expect(screen.getByRole("button", { name: "Novo plano" })).toBeDisabled();
  });

  it("offers renaming on every plan and activation only on inactive plans", async () => {
    render(<TrainingPlanList plans={[strength, unnamed]} actions={actions()} />);
    const [first, second] = cards();

    await openMenu(first!);
    expect(screen.getByRole("menuitem", { name: "Renomear" })).toBeVisible();
    expect(screen.queryByRole("menuitem", { name: "Tornar ativo" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

    await openMenu(second!);
    expect(screen.getByRole("menuitem", { name: "Tornar ativo" })).toBeVisible();
  });

  it("renames a plan with the typed name and refreshes the list", async () => {
    const planActions = actions();
    render(<TrainingPlanList plans={[strength, unnamed]} actions={planActions} />);

    await openMenu(cards()[1]!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Renomear" }));
    const dialog = await screen.findByRole("dialog", { name: "Renomear plano" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nome do plano" }), {
      target: { value: "Calistenia" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    const formData = vi.mocked(planActions.rename).mock.calls[0]![0];
    expect(Object.fromEntries(formData)).toEqual({ planVersionId: "b", name: "Calistenia" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the rename dialog open with the error when the name is rejected", async () => {
    const planActions = actions();
    vi.mocked(planActions.rename).mockResolvedValueOnce({ status: "invalid", field: "name" });
    render(<TrainingPlanList plans={[strength]} actions={planActions} />);

    await openMenu(cards()[0]!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Renomear" }));
    const dialog = await screen.findByRole("dialog", { name: "Renomear plano" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));

    expect(await within(dialog).findByText("Informe um nome com até 80 caracteres.")).toBeVisible();
    expect(navigation.refresh).not.toHaveBeenCalled();
  });

  it("names the plan being replaced before activating another one", async () => {
    const planActions = actions();
    render(<TrainingPlanList plans={[strength, unnamed]} actions={planActions} />);

    await openMenu(cards()[1]!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Tornar ativo" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Tornar “Plano sem nome” o plano ativo?",
    });
    expect(within(dialog).getByText("“Treino de força” deixa de ser o plano ativo.")).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tornar ativo" }));

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    const formData = vi.mocked(planActions.activate).mock.calls[0]![0];
    expect(Object.fromEntries(formData)).toEqual({ planVersionId: "b" });
  });

  it("shows the empty state when there is no plan", () => {
    render(<TrainingPlanList plans={[]} actions={actions()} />);

    expect(screen.getByRole("heading", { level: 2, name: "Nenhum plano" })).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
