import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "../../../../../../tests/support/render-localized";
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
vi.mock("../tag-picker/tag-picker", () => ({
  TagPicker: ({
    value,
    onChange,
  }: {
    value: string | null;
    onChange: (tagId: string | null) => void;
  }) => <button onClick={() => onChange("study")}>{value ?? "no tag"}</button>,
}));

import { ScheduleActivityEditor } from "./schedule-activity-editor";
import type { ScheduleActivity } from "../../../application/schedule-range";
const state = vi.hoisted(() => ({
  submit: vi.fn(),
  setEditor: vi.fn(),
  requestTraining: vi.fn(),
  pending: false,
}));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleWorkspace: () => state,
}));
vi.mock("../schedule-clock/schedule-clock", () => ({
  ScheduleClock: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: string;
    onChange: (v: string) => void;
  }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
}));
vi.mock(
  "../schedule-select/schedule-select",
  () => import("../../../../../../tests/support/schedule-select.mock"),
);
const activity: ScheduleActivity = {
  id: "work",
  revision: 3,
  title: "Work",
  startsAt: "2026-11-17T12:00:00.000Z",
  endsAt: "2026-11-17T21:00:00.000Z",
  scheduledDate: null,
  parentActivityId: null,
  colorKey: null,
  tagId: null,
  linkedCount: 2,
};
const editor = { kind: "activity", date: "2026-11-17" } as const;
describe("schedule activity editing", () => {
  it("creates a timed activity using the selected interval", () => {
    render(<ScheduleActivityEditor editor={{ ...editor, start: "08:00", end: "08:30" }} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Título" }), {
      target: { value: "Study" },
    });
    fireEvent.click(screen.getByRole("button", { name: "no tag" }));
    fireEvent.submit(screen.getByRole("textbox", { name: "Título" }).closest("form")!);
    expect(state.submit).toHaveBeenCalledWith({
      kind: "create_activity",
      title: "Study",
      tagId: "study",
      scheduledDate: null,
      startsAt: "2026-11-17T11:00:00.000Z",
      endsAt: "2026-11-17T11:30:00.000Z",
    });
  });
  it("creates an untimed activity and can cancel", () => {
    render(<ScheduleActivityEditor editor={editor} />);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(screen.getByRole("textbox", { name: "Título" }).closest("form")!);
    expect(state.submit).toHaveBeenCalledWith(
      expect.objectContaining({ scheduledDate: "2026-11-17", startsAt: null, endsAt: null }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(state.setEditor).toHaveBeenCalledWith(null);
  });
  it("requests a policy before moving a parent and submits shifted children", () => {
    render(<ScheduleActivityEditor editor={editor} activity={activity} />);
    fireEvent.change(screen.getByDisplayValue("09:00"), { target: { value: "11:00" } });
    fireEvent.change(screen.getByDisplayValue("18:00"), { target: { value: "20:00" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Título" }).closest("form")!);
    expect(state.submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "shift" } });
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    expect(state.submit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "update_activity", policy: "shift", expectedRevision: 3 }),
    );
  });
  it("saves a new start of a parent without asking for a policy", () => {
    render(<ScheduleActivityEditor editor={editor} activity={activity} />);
    fireEvent.change(screen.getByDisplayValue("09:00"), { target: { value: "08:00" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Título" }).closest("form")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        policy: "keep",
        startsAt: "2026-11-17T11:00:00.000Z",
        endsAt: activity.endsAt,
      }),
    );
  });
  it("removes the time of a parent without asking for a policy", () => {
    render(<ScheduleActivityEditor editor={editor} activity={activity} />);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(screen.getByRole("textbox", { name: "Título" }).closest("form")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.submit).toHaveBeenCalledWith(
      expect.objectContaining({ scheduledDate: "2026-11-17", startsAt: null, endsAt: null }),
    );
  });
  it("confirms deletion with the selected child policy", () => {
    render(<ScheduleActivityEditor editor={editor} activity={activity} />);
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "remove" } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Excluir" }));
    expect(state.submit).toHaveBeenCalledWith({
      kind: "delete_activity",
      activityId: "work",
      expectedRevision: 3,
      policy: "remove",
    });
  });
  it("hands plan training off to the executor selector", () => {
    render(<ScheduleActivityEditor editor={editor} />);
    fireEvent.click(screen.getByRole("button", { name: "Treino do plano" }));
    expect(state.requestTraining).toHaveBeenCalledWith("2026-11-17", "09:00", "10:00");
    expect(state.setEditor).toHaveBeenCalledWith(null);
  });
});
