import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "../../../../../../tests/support/render-localized";
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
vi.mock(
  "../schedule-select/schedule-select",
  () => import("../../../../../../tests/support/schedule-select.mock"),
);

import { ScheduleConfirm } from "./schedule-confirm";

const dialog = {
  title: "Excluir Trabalho?",
  description: "2 itens vinculados",
  action: "Excluir",
  policyLabel: "Itens",
  policies: [
    { value: "keep", label: "Manter" },
    { value: "remove", label: "Remover" },
  ],
} as const;

describe("confirmation with a decision", () => {
  it("confirms the selected policy and supports cancel", () => {
    const confirm = vi.fn();
    const close = vi.fn();
    render(<ScheduleConfirm {...dialog} busy={false} confirm={confirm} close={close} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "remove" } });
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(confirm).toHaveBeenCalledWith("remove");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(close).toHaveBeenCalledOnce();
  });

  it("answers with the first policy when there is nothing to decide", () => {
    const confirm = vi.fn();
    render(
      <ScheduleConfirm
        {...dialog}
        decides={false}
        busy={false}
        confirm={confirm}
        close={vi.fn()}
      />,
    );
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(confirm).toHaveBeenCalledWith("keep");
  });

  it("locks its actions while it saves", () => {
    render(<ScheduleConfirm {...dialog} busy confirm={vi.fn()} close={vi.fn()} />);
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });
});
