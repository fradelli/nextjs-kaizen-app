import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../tests/support/render-localized";
import { EditableText } from "./editable-text";
import type { EditableTextSave } from "./editable-text.types";

afterEach(cleanup);

function renderTitle(value: string | null, onSave: EditableTextSave = vi.fn(async () => null)) {
  return render(
    <h2>
      <EditableText
        value={value}
        onSave={onSave}
        label="Nome"
        editLabel={(text) => `Renomear ${text ?? "sem nome"}`}
        placeholder="Sem nome"
        maxLength={20}
      >
        {(text) => <span data-testid="text">{text ?? "Sem nome"}</span>}
      </EditableText>
    </h2>,
  );
}

function edit(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  return screen.getByRole("textbox", { name: "Nome" });
}

describe("EditableText", () => {
  it("makes the text editable where it is, all selected, with a plain text field", () => {
    renderTitle("Treino 2");

    expect(screen.getByTestId("text")).toHaveTextContent("Treino 2");
    const field = edit("Renomear Treino 2");
    expect(screen.queryByTestId("text")).toBeNull();
    expect(field).toHaveValue("Treino 2");
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute("maxLength", "20");
    expect((field as HTMLInputElement).selectionStart).toBe(0);
    expect((field as HTMLInputElement).selectionEnd).toBe("Treino 2".length);
    expect(screen.getByRole("button", { name: "Renomear Treino 2" })).toBeVisible();
  });

  it("saves the trimmed text with Enter, shows it at once, and gives focus back to the pencil", async () => {
    const onSave = vi.fn<EditableTextSave>(async () => null);
    renderTitle("Treino 2", onSave);

    fireEvent.change(edit("Renomear Treino 2"), { target: { value: "  Treino   B " } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

    await waitFor(() => expect(screen.getByTestId("text")).toHaveTextContent("Treino B"));
    expect(onSave).toHaveBeenCalledExactlyOnceWith("Treino B");
    // Focus returns in an effect after the text shows, so a loaded runner can see it late.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Renomear Treino B" })).toHaveFocus(),
    );
  });

  it("saves when the text loses focus and leaves focus where it went", async () => {
    const onSave = vi.fn<EditableTextSave>(async () => null);
    renderTitle(null, onSave);

    const field = edit("Renomear sem nome");
    expect(field).toHaveAttribute("placeholder", "Sem nome");
    fireEvent.change(field, { target: { value: "Treino A" } });
    fireEvent.blur(field);

    await waitFor(() => expect(screen.getByTestId("text")).toHaveTextContent("Treino A"));
    expect(onSave).toHaveBeenCalledExactlyOnceWith("Treino A");
    expect(screen.getByRole("button", { name: "Renomear Treino A" })).not.toHaveFocus();
  });

  it("gives up with Esc and does not save unchanged text", () => {
    const onSave = vi.fn<EditableTextSave>(async () => null);
    renderTitle("Treino 2", onSave);

    fireEvent.change(edit("Renomear Treino 2"), { target: { value: "Outro" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.getByTestId("text")).toHaveTextContent("Treino 2");
    expect(screen.getByRole("button", { name: "Renomear Treino 2" })).toHaveFocus();

    fireEvent.change(edit("Renomear Treino 2"), { target: { value: " Treino 2 " } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(screen.getByTestId("text")).toHaveTextContent("Treino 2");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("keeps the text editable with the error when saving fails", async () => {
    renderTitle(
      "Treino 2",
      vi.fn(async () => "Nome inválido."),
    );

    const field = edit("Renomear Treino 2");
    fireEvent.change(field, { target: { value: "x" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Nome inválido.");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveFocus();
    expect(screen.queryByTestId("text")).toBeNull();
  });

  it("keeps editing when the pencil is pressed again", () => {
    renderTitle("Treino 2");

    const field = edit("Renomear Treino 2");
    const pencil = screen.getByRole("button", { name: "Renomear Treino 2" });
    expect(fireEvent.mouseDown(pencil)).toBe(false);
    fireEvent.click(pencil);
    expect(screen.getByRole("textbox")).toBe(field);
  });

  it("shows a new value once it arrives", async () => {
    const view = renderTitle("Treino 2");

    fireEvent.change(edit("Renomear Treino 2"), { target: { value: "Treino B" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    await waitFor(() => expect(screen.getByTestId("text")).toHaveTextContent("Treino B"));

    view.rerender(
      <h2>
        <EditableText
          value="Treino C"
          onSave={vi.fn(async () => null)}
          label="Nome"
          editLabel={(text) => `Renomear ${text}`}
        >
          {(text) => <span data-testid="text">{text}</span>}
        </EditableText>
      </h2>,
    );
    expect(screen.getByTestId("text")).toHaveTextContent("Treino C");
  });
});
