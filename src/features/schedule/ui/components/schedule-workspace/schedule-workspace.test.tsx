import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import {
  activityFixture,
  listFixture,
  patchFixture,
  reservationFixture,
  todoFixture,
} from "../../../../../../tests/support/schedule-fixtures";
import type { ScheduleCommand, ScheduleResult } from "../../../application/schedule-command";
import { ScheduleWorkspace } from "./schedule-workspace";
import { useScheduleData, useScheduleEditorAction } from "./schedule-workspace.context";
import { ScheduleControls } from "../schedule-controls/schedule-controls";
import type { ScheduleWorkspaceProps } from "./schedule-workspace.types";

const { refresh, notify } = vi.hoisted(() => ({ refresh: vi.fn(), notify: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@fradelli/ui/toast", () => ({ toast: { add: notify }, Toaster: () => null }));
vi.mock("../schedule-panel/schedule-panel", () => ({
  SchedulePanel: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <aside aria-label={title}>{children}</aside>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const inbox = listFixture({ id: "inbox", name: "Inbox", systemKey: "inbox" });

/** Answers like the server: with the rows that the command created. */
async function mutate(command: ScheduleCommand): Promise<ScheduleResult> {
  const patch =
    command.kind === "create_todo"
      ? patchFixture({
          groups: command.listId ? [] : [inbox],
          todos: [
            todoFixture({ id: "new", listId: command.listId ?? inbox.id, title: command.title }),
          ],
        })
      : command.kind === "create_list"
        ? patchFixture({ groups: [listFixture({ id: "new", name: command.name })] })
        : patchFixture();
  return { status: "saved", id: "new", revision: 0, affectedDates: [], patch };
}
function props(): ScheduleWorkspaceProps {
  return {
    children: <ScheduleControls />,
    initialLists: {
      items: [listFixture({ name: "Trabalho", colorKey: "purple" })],
      nextCursor: null,
    },
    initialTodos: { listId: "list", page: { items: [], nextCursor: null } },
    tags: [],
    range: { activities: [], reservations: [] },
    date: "2026-11-17",
    visibleDates: ["2026-11-17"],
    mutate: vi.fn(mutate),
    onCalendarPatch: vi.fn(),
    loadLists: vi.fn(),
    loadTodos: vi.fn(async () => ({ items: [], nextCursor: null })),
  };
}

function SelectPeriod() {
  const setEditor = useScheduleEditorAction();
  return (
    <button
      onClick={() =>
        setEditor({ kind: "activity", date: "2026-11-17", start: "09:00", end: "10:00" })
      }
    >
      select period
    </button>
  );
}
const selectPeriod = () => fireEvent.click(screen.getByRole("button", { name: "select period" }));

describe("schedule panels", () => {
  it("creates a task inline in Inbox and retries the same operation after failure", async () => {
    const input = props();
    const save = vi.fn(mutate).mockRejectedValueOnce(new Error("offline"));
    render(<ScheduleWorkspace {...input} mutate={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Tarefas" }));
    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    const name = screen.getByRole("textbox", { name: "Nome da tarefa" }) as HTMLInputElement;
    expect(name).toHaveFocus();
    expect(name.selectionEnd).toBe("Nova tarefa".length);
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: "Revisar PR" } });
    fireEvent.keyDown(name, { key: "Enter" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument(),
    );
    expect(name).toHaveValue("Revisar PR");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.getByText("Revisar PR")).toBeInTheDocument());
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0][0]).toEqual(save.mock.calls[1][0]);
    expect(save.mock.calls[1][0]).toMatchObject({
      kind: "create_todo",
      listId: null,
      title: "Revisar PR",
      estimatedMinutes: null,
    });
  });

  it("toggles from the group heading and adds a task without toggling it closed", () => {
    render(<ScheduleWorkspace {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: "Tarefas" }));
    const group = screen.getByRole("button", { name: "Trabalho" });
    expect(group).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByText("Trabalho", { exact: true }));
    expect(group).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByText("Trabalho", { exact: true }));
    expect(group).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa em Trabalho" }));
    expect(group).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("textbox", { name: "Nome da tarefa" })).toHaveFocus();
  });
  it("keeps checkbox completion separate from inline task renaming", async () => {
    const input = props();
    input.initialTodos!.page.items = [
      {
        id: "task",
        listId: "list",
        title: "Review code",
        revision: 0,
        estimatedMinutes: null,
        completedAt: null,
      },
    ];
    render(<ScheduleWorkspace {...input} />);
    fireEvent.click(screen.getByRole("button", { name: "Tarefas" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Review code/ }));
    expect(screen.queryByRole("textbox", { name: "Nome da tarefa" })).not.toBeInTheDocument();
    await waitFor(() => expect(input.mutate).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Review code" }));
    expect(screen.getByRole("textbox", { name: "Nome da tarefa" })).toHaveFocus();
  });

  it("creates a group inline, selects its default name and saves the replacement once", async () => {
    const input = props();
    render(<ScheduleWorkspace {...input} />);
    fireEvent.click(screen.getByRole("button", { name: "Tarefas" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo grupo" }));
    const name = screen.getByRole("textbox", { name: "Nome do grupo" }) as HTMLInputElement;
    expect(name).toHaveFocus();
    expect(name.selectionStart).toBe(0);
    expect(name.selectionEnd).toBe("Novo grupo".length);
    vi.useFakeTimers();
    act(() => vi.advanceTimersByTime(60_000));
    vi.useRealTimers();
    expect(input.mutate).not.toHaveBeenCalled();
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: "English" } });
    fireEvent.keyDown(name, { key: "Enter" });
    await waitFor(() =>
      expect(screen.queryByRole("textbox", { name: "Nome do grupo" })).not.toBeInTheDocument(),
    );
    expect(screen.getByText("English")).toBeInTheDocument();
    expect(input.mutate).toHaveBeenCalledTimes(1);
    expect(input.mutate).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "create_list", name: "English" }),
    );
  });

  it("keeps a failed group name and retries without duplicating the creation", async () => {
    const input = props();
    const save = vi.fn(mutate).mockRejectedValueOnce(new Error("offline"));
    render(<ScheduleWorkspace {...input} mutate={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Tarefas" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo grupo" }));
    const name = screen.getByRole("textbox", { name: "Nome do grupo" });
    fireEvent.change(name, { target: { value: "Reading" } });
    fireEvent.blur(name);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument(),
    );
    expect(name).toHaveValue("Reading");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.getByText("Reading")).toBeInTheDocument());
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0][0]).toEqual(save.mock.calls[1][0]);
  });

  it("toggles the panel and opens task or group creation with keyboard shortcuts", () => {
    render(<ScheduleWorkspace {...props()} />);
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(screen.getByRole("button", { name: "Novo grupo" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(screen.queryByRole("button", { name: "Novo grupo" })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    expect(screen.getByRole("textbox", { name: "Nome da tarefa" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true, shiftKey: true });
    const group = screen.getByRole("textbox", { name: "Nome do grupo" });
    expect(group).toHaveFocus();
    fireEvent.keyDown(group, { key: "b", ctrlKey: true });
    expect(group).toBeInTheDocument();
  });

  it("opens tasks without a form and creates an activity after selecting a period", async () => {
    const input = { ...props(), children: <SelectPeriod /> };
    render(<ScheduleWorkspace {...input} />);
    fireEvent.keyDown(window, { ctrlKey: true, code: "Slash" });
    expect(screen.queryByRole("textbox", { name: "T\u00edtulo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo grupo" })).toBeInTheDocument();
    selectPeriod();
    fireEvent.change(screen.getByRole("textbox", { name: "T\u00edtulo" }), {
      target: { value: "Buscar encomenda" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem hor\u00e1rio" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    await waitFor(() => expect(input.mutate).toHaveBeenCalledOnce());
    expect(vi.mocked(input.mutate).mock.calls[0][0]).toMatchObject({
      kind: "create_activity",
      title: "Buscar encomenda",
      startsAt: null,
      endsAt: null,
      scheduledDate: "2026-11-17",
      tagId: null,
    });
  });

  it("hides the creation form on Escape while keeping tasks in the same panel", () => {
    render(
      <ScheduleWorkspace {...props()}>
        <SelectPeriod />
      </ScheduleWorkspace>,
    );
    selectPeriod();
    expect(screen.getByRole("textbox", { name: "T\u00edtulo" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "T\u00edtulo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo grupo" })).toBeInTheDocument();
  });

  it.each(["activity", "reserve"] as const)(
    "never turns the editor of a saved item (%s) into a creation form",
    (kind) => {
      function OpenItem() {
        const setEditor = useScheduleEditorAction();
        const editor =
          kind === "activity"
            ? { kind, id: "work", date: "2026-11-17" }
            : { kind, id: "reservation" };
        return <button onClick={() => setEditor(editor)}>open item</button>;
      }
      const input = { ...props(), children: <OpenItem /> };
      const range = {
        activities: [activityFixture({ id: "work" })],
        reservations: [reservationFixture({ parentActivityId: "work" })],
      };
      const view = render(<ScheduleWorkspace {...input} range={range} />);
      fireEvent.click(screen.getByRole("button", { name: "open item" }));
      expect(screen.getByRole("complementary", { name: "Atividade" })).toBeInTheDocument();

      // Another week is on screen, without the open item.
      view.rerender(<ScheduleWorkspace {...input} />);
      expect(screen.queryByRole("textbox", { name: "Título" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Adicionar" })).not.toBeInTheDocument();
      expect(screen.getByRole("complementary", { name: "Tarefas" })).toBeInTheDocument();
    },
  );

  it("does not draw the calendar again when the panel opens or closes", () => {
    const draw = vi.fn();
    function Calendar() {
      useScheduleData();
      draw();
      return null;
    }
    render(
      <ScheduleWorkspace {...props()}>
        <Calendar />
      </ScheduleWorkspace>,
    );
    const { length } = draw.mock.calls;
    fireEvent.keyDown(window, { ctrlKey: true, key: "b" });
    expect(screen.getByRole("button", { name: "Novo grupo" })).toBeInTheDocument();
    fireEvent.keyDown(window, { ctrlKey: true, key: "b" });
    expect(draw).toHaveBeenCalledTimes(length);
  });
});
