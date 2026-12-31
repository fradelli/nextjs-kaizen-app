import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

import { TagEditor } from "./tag-editor";
const state = vi.hoisted(() => ({ saveMutation: vi.fn(), pending: false }));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleWorkspace: () => state,
}));
describe("tag editor", () => {
  it("creates a custom tag with its chosen color", async () => {
    const saved = vi.fn();
    state.saveMutation.mockResolvedValue({ status: "saved", id: "hobbies" });
    render(<TagEditor close={vi.fn()} saved={saved} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Hobbies" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "green" } });
    fireEvent.submit(screen.getByRole("textbox").closest("form")!);
    await waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith("hobbies"));
    expect(state.saveMutation).toHaveBeenCalledWith(
      {
        kind: "create_tag",
        name: "Hobbies",
        colorKey: "green",
      },
      expect.objectContaining({ onRefused: expect.any(Function) }),
    );
  });
  it("edits a custom tag and stays open when saving fails", async () => {
    const saved = vi.fn();
    state.saveMutation.mockResolvedValue(null);
    render(
      <TagEditor
        tag={{ id: "study", name: "Study", colorKey: "blue", revision: 2, systemKey: null }}
        close={vi.fn()}
        saved={saved}
      />,
    );
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Estudo" } });
    fireEvent.submit(screen.getByRole("textbox").closest("form")!);
    await waitFor(() =>
      expect(state.saveMutation).toHaveBeenCalledWith(
        {
          kind: "update_tag",
          tagId: "study",
          expectedRevision: 2,
          name: "Estudo",
          colorKey: "blue",
        },
        expect.objectContaining({ onRefused: expect.any(Function) }),
      ),
    );
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox")).toHaveValue("Estudo");
  });
  it("protects the name of a system tag, and still sends it with a new color", async () => {
    state.saveMutation.mockResolvedValue({ status: "saved", id: "t" });
    render(
      <TagEditor
        tag={{ id: "t", name: "Treino", colorKey: "green", revision: 0, systemKey: "training" }}
        close={vi.fn()}
        saved={vi.fn()}
      />,
    );
    expect(screen.getByRole("textbox")).toBeDisabled();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "red" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(state.saveMutation).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Treino", colorKey: "red" }),
        expect.anything(),
      ),
    );
  });
  it("marks an empty name when the person leaves it, without a request", async () => {
    const user = userEvent.setup();
    render(<TagEditor close={vi.fn()} saved={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: "Nome" })).toHaveFocus();
    await user.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent("Preencha este campo.");
    expect(screen.getByRole("textbox")).toBeInvalid();
    await user.click(screen.getByRole("button", { name: "Criar tag" }));
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.getByRole("group", { name: /^1 campo precisa/ })).toBeInTheDocument();
    expect(state.saveMutation).not.toHaveBeenCalled();
    await user.type(screen.getByRole("textbox"), "H");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("does not lose a press on Cancel to the error of the field just left", async () => {
    const close = vi.fn();
    render(<TagEditor close={close} saved={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(close).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it.each([
    ["at the field it is about", { error: "invalid", code: "immutable_tag" }, true],
    ["as a message of the form", { error: "conflict", code: "revision_changed" }, false],
    ["without a connection as a message of the form", { error: "unavailable" }, false],
  ])("shows a refused save %s, and keeps the name", async (_, refusal, atField) => {
    state.saveMutation.mockImplementation(async (_command, { onRefused }) => {
      onRefused(refusal);
      return null;
    });
    const user = userEvent.setup();
    render(<TagEditor close={vi.fn()} saved={vi.fn()} />);
    await user.type(screen.getByRole("textbox"), "Hobby{Enter}");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("Hobby");
    expect(screen.getByRole("textbox").matches("[aria-invalid=true]")).toBe(atField);
    expect(screen.queryAllByRole("group", { name: /^1 campo/ })).toHaveLength(atField ? 1 : 0);
  });
});
