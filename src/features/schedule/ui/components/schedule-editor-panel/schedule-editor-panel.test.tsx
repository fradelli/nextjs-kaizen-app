import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import { patchFixture } from "../../../../../../tests/support/schedule-fixtures";
import { ScheduleControls } from "../schedule-controls/schedule-controls";
import { ScheduleWorkspace } from "../schedule-workspace/schedule-workspace";
import { useScheduleEditorAction } from "../schedule-workspace/schedule-workspace.context";
import type { ScheduleWorkspaceProps } from "../schedule-workspace/schedule-workspace.types";

vi.mock("@fradelli/ui/toast", () => ({ toast: { add: vi.fn() }, Toaster: () => null }));

const mutate = vi.fn<ScheduleWorkspaceProps["mutate"]>();

beforeEach(() => {
  const place = document.createElement("div");
  place.id = "schedule-editor-panel";
  document.body.append(place);
  mutate.mockResolvedValue({
    status: "saved",
    id: "new",
    revision: 0,
    affectedDates: [],
    patch: patchFixture(),
  });
});
afterEach(() => {
  cleanup();
  document.getElementById("schedule-editor-panel")?.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

function SelectPeriod() {
  const setEditor = useScheduleEditorAction();
  const select = () =>
    setEditor({ kind: "activity", date: "2020-01-07", start: "11:00", end: "11:30" });
  return <button onClick={select}>select period</button>;
}

function openPanel(visibleDates = ["2020-01-06", "2020-01-07"]) {
  render(
    <ScheduleWorkspace
      initialLists={{ items: [], nextCursor: null }}
      initialTodos={null}
      tags={[]}
      range={{ activities: [], reservations: [] }}
      date="2020-01-07"
      visibleDates={visibleDates}
      mutate={mutate}
      onCalendarPatch={vi.fn()}
      loadLists={vi.fn()}
      loadTodos={vi.fn()}
    >
      <ScheduleControls />
      <SelectPeriod />
    </ScheduleWorkspace>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Tarefas" }));
}
const newActivity = () => screen.getByRole("button", { name: "Nova atividade" });
const title = () => screen.getByRole("textbox", { name: "Título" });
const queryTitle = () => screen.queryByRole("textbox", { name: "Título" });

describe.each([
  ["desktop", false],
  ["mobile", true],
])("new activity from the %s panel", (_, mobile) => {
  beforeEach(async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: mobile,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    openPanel();
    expect(queryTitle()).not.toBeInTheDocument();
    // The dialog takes its initial focus a frame after it opens.
    if (mobile)
      await waitFor(() => expect(screen.getByRole("button", { name: "Recolher" })).toHaveFocus());
    newActivity().focus();
    fireEvent.click(newActivity());
  });

  it("opens the form with the focus in the title and creates the activity", async () => {
    expect(title()).toHaveFocus();
    fireEvent.change(title(), { target: { value: "Leitura" } });
    fireEvent.submit(title().closest("form")!);
    await waitFor(() => expect(queryTitle()).not.toBeInTheDocument());
    expect(mutate.mock.calls[0][0]).toMatchObject({
      kind: "create_activity",
      title: "Leitura",
      startsAt: "2020-01-06T12:00:00.000Z",
      endsAt: "2020-01-06T13:00:00.000Z",
    });
    expect(newActivity()).toHaveFocus();
  });

  it("returns the focus to the button after Cancel", () => {
    const cancel = screen.getByRole("button", { name: "Cancelar" });
    cancel.focus();
    fireEvent.click(cancel);
    expect(queryTitle()).not.toBeInTheDocument();
    expect(newActivity()).toHaveFocus();
  });

  it.each(["title", "tag"])("returns the focus to the button after Escape in the %s", (place) => {
    const field =
      place === "title" ? title() : screen.getByRole("button", { name: "Adicionar tag" });
    field.focus();
    fireEvent.keyDown(field, { key: "Escape" });
    expect(queryTitle()).not.toBeInTheDocument();
    expect(newActivity()).toHaveFocus();
  });
});

describe("new activity beside another form", () => {
  it("replaces the form of a selected period, and keeps its own values when used again", () => {
    openPanel();
    fireEvent.click(screen.getByRole("button", { name: "select period" }));
    fireEvent.change(title(), { target: { value: "Typed" } });
    fireEvent.click(newActivity());
    expect(title()).toHaveValue("");
    fireEvent.change(title(), { target: { value: "Leitura" } });
    newActivity().focus();
    fireEvent.click(newActivity());
    expect(title()).toHaveValue("Leitura");
    expect(title()).toHaveFocus();
  });

  it("keeps the typed values when used again after the next quarter hour", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2020-01-07T17:14:00Z"));
    openPanel();
    fireEvent.click(newActivity());
    fireEvent.change(title(), { target: { value: "Leitura" } });
    vi.setSystemTime(new Date("2020-01-07T17:16:00Z"));
    fireEvent.click(newActivity());
    expect(title()).toHaveValue("Leitura");
    expect(title()).toHaveFocus();
  });

  it("does not take the focus when the form came from the grid", () => {
    openPanel();
    const grid = screen.getByRole("button", { name: "select period" });
    grid.focus();
    fireEvent.click(grid);
    expect(grid).toHaveFocus();
    title().focus();
    fireEvent.keyDown(title(), { key: "Escape" });
    expect(queryTitle()).not.toBeInTheDocument();
    expect(newActivity()).not.toHaveFocus();
  });
});
