import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "../../../../../../tests/support/render-localized";
import { NutritionConfirmDialog } from "./nutrition-confirm-dialog";

afterEach(cleanup);

describe("NutritionConfirmDialog", () => {
  it("confirms or cancels", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <NutritionConfirmDialog
        title="Remover “Almoço”?"
        description="Só vale depois."
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Remover “Almoço”?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remover" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows a notice with a single close button", () => {
    render(
      <NutritionConfirmDialog
        title="Aviso"
        description="Texto"
        cancelLabel="Fechar"
        onClose={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole("dialog"))
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Fechar"]);
  });
});
