import { afterEach, expect, it, vi } from "vitest";
import { DragDropProvider } from "@dnd-kit/react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import { todoFixture } from "../../../../../../tests/support/schedule-fixtures";
import { TodoTaskRow } from "./todo-task-row";

const state = vi.hoisted(() => ({
  pending: false,
  submit: vi.fn(),
  setEditor: vi.fn(),
  saveMutation: vi.fn(),
}));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleWorkspace: () => state,
  useScheduleData: () => state,
  useSchedulePanel: () => state,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const todo = todoFixture();

it("keeps the inline editor outside a disabled drag handle and opens the form", async () => {
  render(
    <DragDropProvider>
      <TodoTaskRow todo={todo} />
    </DragDropProvider>,
  );
  const handle = screen.getByRole("button", { name: "Review" });
  // dnd-kit annotates the handle asynchronously; wait until it is active.
  await waitFor(() => expect(handle).toHaveAttribute("aria-roledescription", "draggable"));
  fireEvent.click(handle);
  const input = await screen.findByRole("textbox", { name: "Nome da tarefa" });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(input.closest('[aria-disabled="true"]')).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Agendar ou mover" }));
  expect(state.setEditor).toHaveBeenCalledWith({ kind: "todo", todo });
});

it("completes the task with its revision", () => {
  render(
    <DragDropProvider>
      <TodoTaskRow todo={todo} />
    </DragDropProvider>,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Concluir Review" }));
  expect(state.submit).toHaveBeenCalledWith(
    { kind: "complete", todoId: "task", expectedRevision: 7, completed: true },
    false,
  );
});
