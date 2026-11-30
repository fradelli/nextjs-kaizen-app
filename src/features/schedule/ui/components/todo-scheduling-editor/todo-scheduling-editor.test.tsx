import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import { activityFixture, todoFixture } from "../../../../../../tests/support/schedule-fixtures";
import { TodoSchedulingEditor } from "./todo-scheduling-editor";

vi.mock(
  "../schedule-select/schedule-select",
  () => import("../../../../../../tests/support/schedule-select.mock"),
);
const activity = activityFixture();
const todo = todoFixture();
const state = vi.hoisted(() => ({
  pending: false,
  date: "2026-11-30",
  saveMutation: vi.fn(),
  setEditor: vi.fn(),
  changedTodos: new Map(),
  range: { activities: [] as unknown[], reservations: [] as unknown[] },
  lists: {
    items: [
      { id: "list", name: "Inbox" },
      { id: "other", name: "Study" },
    ],
  },
}));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleWorkspace: () => state,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.range.activities = [];
});
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => screen.getByRole("button", { name: "Salvar" });

describe("scheduling without dragging", () => {
  it("creates an independent block and closes after saving", async () => {
    state.saveMutation.mockResolvedValue({ status: "saved" });
    render(<TodoSchedulingEditor todo={todo} />);
    fireEvent.click(save());
    await waitFor(() => expect(state.setEditor).toHaveBeenCalledWith(null));
    expect(state.saveMutation).toHaveBeenCalledExactlyOnceWith({
      kind: "reserve_new",
      todoId: "task",
      expectedRevision: 7,
      startsAt: "2026-11-30T12:00:00.000Z",
    });
  });

  it("reserves inside a block and rejects a time outside it", async () => {
    state.range.activities = [activity];
    state.saveMutation.mockResolvedValue(null);
    render(<TodoSchedulingEditor todo={todo} />);
    choose("Bloco de destino", "block");
    choose("Data inicial", "2026-12-01");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(save()).toBeDisabled();
    choose("Data inicial", "2026-11-30");
    fireEvent.click(save());
    await waitFor(() =>
      expect(state.saveMutation).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "reserve", parentActivityId: "block" }),
      ),
    );
    expect(state.setEditor).not.toHaveBeenCalled();
  });

  it("moves to another group, never to the current one, and survives an empty date", async () => {
    state.saveMutation.mockResolvedValue({ status: "saved" });
    render(<TodoSchedulingEditor todo={todo} />);
    choose("Data inicial", "");
    expect(save()).toBeDisabled();
    choose("Ação", "group");
    expect(save()).toBeDisabled();
    fireEvent.change(screen.getAllByRole("combobox")[1]!, { target: { value: "other" } });
    fireEvent.click(save());
    await waitFor(() =>
      expect(state.saveMutation).toHaveBeenCalledExactlyOnceWith({
        kind: "change_list",
        todoId: "task",
        expectedRevision: 7,
        listId: "other",
      }),
    );
  });

  it("cancels without writing", () => {
    render(<TodoSchedulingEditor todo={todo} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(state.setEditor).toHaveBeenCalledWith(null);
    expect(state.saveMutation).not.toHaveBeenCalled();
  });
});
