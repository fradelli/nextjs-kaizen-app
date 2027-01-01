import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../tests/support/render-localized";
import { SortableList } from "../sortable-list/sortable-list";
import { ItemCard } from "./item-card";
import type { ItemCardProps } from "./item-card.types";

afterEach(cleanup);

const program: ItemCardProps = {
  id: "p1",
  name: "Força",
  unnamed: "Programa sem nome",
  href: "/programs/1",
  marker: "training",
  facts: { workouts: 3 },
};
const rename = { label: "Nome do programa", onSave: vi.fn(async () => null) };

describe("ItemCard", () => {
  it("opens its page from the name, and leaves out every part without data", () => {
    render(<ItemCard {...program} />);
    const item = screen.getByRole("listitem");
    expect(screen.getByRole("link", { name: "Força" })).toHaveAttribute("href", "/programs/1");
    expect(item).toHaveTextContent(/^Força3 treinos$/);
    expect(item.querySelector('[data-slot="card"]')).toHaveAttribute("data-surface", "solid");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("builds the handle, marker, name, pencil, badge, facts, and menu in one order", () => {
    render(
      <SortableList count={1} onMove={vi.fn()}>
        <ItemCard
          {...program}
          marker={{ letter: "A" }}
          badge="Principal"
          rename={rename}
          order={{ index: 0 }}
          actions={{ delete: vi.fn() }}
        />
      </SortableList>,
    );
    const item = screen.getByRole("listitem");
    expect(item).toHaveTextContent(/^AForçaPrincipal3 treinos$/);
    expect(screen.getAllByRole("button").map((button) => button.ariaLabel)).toEqual([
      "Mover Força",
      "Renomear Força",
      "Mais ações: Força",
    ]);
    for (const button of screen.getAllByRole("button"))
      expect(screen.getByRole("link").contains(button)).toBe(false);
  });

  it("gives each fact the same icon and text in every list", () => {
    const { container, rerender } = render(<ItemCard {...program} facts={{ exercises: 1 }} />);
    const icons = () =>
      [...container.querySelectorAll('[data-slot="card-description"] svg')].map((icon) =>
        icon.getAttribute("class"),
      );
    expect(screen.getByRole("listitem")).toHaveTextContent(/^Força1 exercício$/);
    expect(icons()).toEqual([expect.stringContaining("lucide-layers")]);

    rerender(<ItemCard {...program} facts={{ workouts: 0 }} />);
    expect(screen.getByRole("listitem")).toHaveTextContent(/^ForçaNenhum treino$/);
    expect(icons()).toEqual([expect.stringContaining("lucide-dumbbell")]);

    rerender(<ItemCard {...program} facts={{ dayTypes: 1, meals: 2 }} />);
    expect(screen.getByRole("listitem")).toHaveTextContent(/^Força1 tipo de dia·2 refeições$/);
    expect(icons()).toEqual([
      expect.stringContaining("lucide-calendar-days"),
      expect.stringContaining("lucide-utensils"),
    ]);

    rerender(<ItemCard {...program} facts={{ exercises: 0, plannedMinutes: 40 }} />);
    expect(screen.getByRole("listitem")).toHaveTextContent(
      /^ForçaNenhum exercício·Duração planejada:~ 40 min$/,
    );
    expect(icons()).toEqual([
      expect.stringContaining("lucide-layers"),
      expect.stringContaining("lucide-clock"),
    ]);
  });

  it("shows one quiet name for an item without a name, and edits it from empty", () => {
    render(<ItemCard {...program} name="" rename={rename} actions={{ delete: vi.fn() }} />);
    expect(screen.getByRole("link", { name: "Programa sem nome" })).toHaveClass(
      "text-muted-foreground",
    );
    expect(screen.getByRole("button", { name: "Mais ações: Programa sem nome" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Renomear Programa sem nome" }));
    expect(screen.getByRole("textbox", { name: "Nome do programa" })).toHaveValue("");
  });

  it("keeps one order of actions and gives each one the menu button", async () => {
    const activate = vi.fn();
    render(<ItemCard {...program} actions={{ delete: vi.fn(), duplicate: vi.fn(), activate }} />);
    const trigger = screen.getByRole("button", { name: "Mais ações: Força" });
    fireEvent.click(trigger);
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Definir como principal",
      "Duplicar",
      "Excluir",
    ]);
    fireEvent.click(items[0]!);
    await waitFor(() => expect(activate).toHaveBeenCalledOnce());
    expect(activate.mock.calls[0]![0].current).toBe(trigger);
  });

  it("moves with Alt and the arrows, and keeps its controls unavailable while it is locked", () => {
    const onMove = vi.fn();
    const card = (locked: boolean) => (
      <SortableList count={2} onMove={onMove}>
        <ItemCard
          {...program}
          locked={locked}
          rename={rename}
          order={{ index: 1 }}
          actions={{ delete: vi.fn() }}
        />
      </SortableList>
    );
    const { rerender } = render(card(false));
    fireEvent.keyDown(screen.getByRole("button", { name: "Mover Força" }), {
      key: "ArrowUp",
      altKey: true,
    });
    expect(onMove).toHaveBeenCalledWith(1, 0);
    const link = screen.getByRole("link");
    rerender(card(true));
    const controls = ["Mover Força", "Renomear Força", "Mais ações: Força"];
    for (const name of controls) expect(screen.getByRole("button", { name })).toBeDisabled();
    expect(screen.getByRole("link")).toBe(link);
  });

  it("puts the moves before the deletion in the menu, and stops at the ends", async () => {
    const onMove = vi.fn();
    render(
      <SortableList count={2} onMove={onMove}>
        <ItemCard
          {...program}
          order={{ index: 0 }}
          actions={{ duplicate: vi.fn(), delete: vi.fn() }}
        />
      </SortableList>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Força" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Duplicar",
      "Mover para cima",
      "Mover para baixo",
      "Excluir",
    ]);
    expect(items[1]).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(items[2]!);
    expect(onMove).toHaveBeenCalledExactlyOnceWith(0, 1);
    expect(screen.getByText("Força, posição 2 de 2")).toHaveAttribute("role", "status");
  });

  it("keeps the press of its pencil and its menu out of the drag of the card", () => {
    render(
      <SortableList count={2} onMove={vi.fn()}>
        <ItemCard {...program} rename={rename} order={{ index: 0 }} actions={{ delete: vi.fn() }} />
      </SortableList>,
    );
    const controls = screen.getAllByRole("button");
    expect(controls.map((control) => control.closest("[data-no-drag]") !== null)).toEqual([
      false,
      true,
      true,
    ]);
  });
});
