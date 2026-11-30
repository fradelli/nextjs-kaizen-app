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
vi.mock("../schedule-select/schedule-select", () => ({
  ScheduleSelect: ({
    label,
    value,
    onChange,
    items,
    disabled,
  }: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    items: { value: string; label: string }[];
    disabled?: boolean;
  }) => (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {items.map((i) => (
        <option key={i.value} value={i.value}>
          {i.label}
        </option>
      ))}
    </select>
  ),
}));

import { TagEditor } from "./tag-editor";
const state = vi.hoisted(() => ({ saveMutation: vi.fn(), pending: false }));
vi.mock("../schedule-workspace/schedule-workspace", () => ({ useScheduleWorkspace: () => state }));
describe("tag editor", () => {
  it("creates a custom tag with its chosen color", async () => {
    const saved = vi.fn();
    state.saveMutation.mockResolvedValue({ status: "saved", id: "hobbies" });
    render(<TagEditor close={vi.fn()} saved={saved} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Hobbies" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "green" } });
    fireEvent.submit(screen.getByRole("textbox").closest("form")!);
    await waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith("hobbies"));
    expect(state.saveMutation).toHaveBeenCalledWith({
      kind: "create_tag",
      name: "Hobbies",
      colorKey: "green",
    });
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
      expect(state.saveMutation).toHaveBeenCalledWith({
        kind: "update_tag",
        tagId: "study",
        expectedRevision: 2,
        name: "Estudo",
        colorKey: "blue",
      }),
    );
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox")).toHaveValue("Estudo");
  });
  it("protects the name of a system tag", () => {
    render(
      <TagEditor
        tag={{ id: "t", name: "Treino", colorKey: "green", revision: 0, systemKey: "training" }}
        close={vi.fn()}
        saved={vi.fn()}
      />,
    );
    expect(screen.getByRole("textbox")).toBeDisabled();
  });
});
