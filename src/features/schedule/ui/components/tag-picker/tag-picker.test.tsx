import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import { TagPicker } from "./tag-picker";

const state = vi.hoisted(() => ({
  tags: [
    { id: "study", name: "Study", colorKey: "blue", revision: 2, systemKey: null },
    { id: "training", name: "Treino", colorKey: "purple", revision: 0, systemKey: "training" },
  ],
  saveMutation: vi.fn(),
  pending: false,
}));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleWorkspace: () => state,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
async function openMenu(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  return screen.findByRole("menu");
}

describe("optional tag", () => {
  it("starts with no tag and ends the list with the create action", async () => {
    const onChange = vi.fn();
    render(<TagPicker value={null} onChange={onChange} />);
    await openMenu("Adicionar tag");
    expect(
      [...screen.getByRole("menu").querySelectorAll("[role^=menuitem]")].map(
        (item) => item.textContent,
      ),
    ).toEqual(["Study", "Treino", "Criar tag"]);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Study" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("study");
  });

  it("removes the selected tag", async () => {
    const onChange = vi.fn();
    render(<TagPicker value="study" onChange={onChange} />);
    await openMenu("Tag: Study");
    fireEvent.click(screen.getByRole("menuitem", { name: "Remover tag" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("creates a tag and applies it at once", async () => {
    const onChange = vi.fn();
    state.saveMutation.mockResolvedValue({ status: "saved", id: "hobby" });
    render(<TagPicker value={null} onChange={onChange} />);
    await openMenu("Adicionar tag");
    fireEvent.click(screen.getByRole("menuitem", { name: "Criar tag" }));
    const name = await screen.findByRole("textbox", { name: "Nome" });
    fireEvent.change(name, { target: { value: "Hobby" } });
    fireEvent.submit(name.closest("form")!);
    await waitFor(() => expect(onChange).toHaveBeenCalledExactlyOnceWith("hobby"));
    expect(state.saveMutation).toHaveBeenCalledWith(
      {
        kind: "create_tag",
        name: "Hobby",
        colorKey: "purple",
      },
      expect.objectContaining({ onRefused: expect.any(Function) }),
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("edits the selected tag in place and cancels without changes", async () => {
    const onChange = vi.fn();
    render(<TagPicker value="study" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar tag Study" }));
    expect(screen.getByRole("textbox", { name: "Nome" })).toHaveValue("Study");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
