import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "../../../../../../tests/support/render-localized";
import type { TrainingDayDto } from "../../../application/training-dto";
import type { TrainingCalendarActivityDto } from "../../../application/training-calendar-dto";
import type { TrainingDayFormActions } from "../../training-action.types";
import { TrainingCalendarEvent } from "./training-calendar-event";

const notify = vi.hoisted(() => vi.fn());
vi.mock("@fradelli/ui/toast", () => ({ toast: { add: notify } }));
vi.mock(
  "../training-day-page/components/training-activity-editor-content/training-activity-editor-content",
  () => ({
    TrainingActivityEditorContent: ({
      onClose,
      onCommitted,
    }: {
      onClose: () => void;
      onCommitted: (date: string) => void;
    }) => (
      <div role="dialog">
        <button onClick={onClose}>close</button>
        <button onClick={() => onCommitted("2026-12-01")}>save</button>
      </div>
    ),
  }),
);
vi.mock(
  "../training-day-page/components/training-activity-completion-dialog/training-activity-completion-dialog",
  () => ({
    TrainingActivityCompletionDialog: ({
      onClose,
      onSaved,
    }: {
      onClose: () => void;
      onSaved: (cacheCleared: boolean) => void;
    }) => (
      <div role="dialog">
        <button onClick={onClose}>close record</button>
        <button onClick={() => onSaved(true)}>save record</button>
      </div>
    ),
  }),
);
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const activity = {
  id: "workout",
  type: "mobility",
  name: "Mobilidade",
  plannedStartTime: "07:00",
  actualStartTime: null,
} as TrainingCalendarActivityDto;
const day = { activities: [activity] } as unknown as TrainingDayDto;

function setup(loadTrainingDay = vi.fn(async (): Promise<TrainingDayDto | null> => day)) {
  const onTrainingChanged = vi.fn();
  render(
    <TrainingCalendarEvent
      activity={activity}
      civilDate="2026-11-30"
      actions={{} as TrainingDayFormActions}
      loadTrainingDay={loadTrainingDay}
      onTrainingChanged={onTrainingChanged}
    />,
  );
  const open = () => fireEvent.click(screen.getByRole("button", { name: /Mobilidade/ }));
  return { loadTrainingDay, onTrainingChanged, open };
}

describe("workout card of the calendar", () => {
  it("loads the workout only when it opens, and reports both dates of a move", async () => {
    const { loadTrainingDay, onTrainingChanged, open } = setup();
    expect(screen.getByText("07:00")).toBeInTheDocument();
    expect(loadTrainingDay).not.toHaveBeenCalled();
    open();
    fireEvent.click(await screen.findByRole("button", { name: "save" }));
    expect(onTrainingChanged).toHaveBeenCalledExactlyOnceWith(["2026-11-30", "2026-12-01"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("reads the workout again after the editor closes", async () => {
    const { loadTrainingDay, open } = setup();
    open();
    fireEvent.click(await screen.findByRole("button", { name: "close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    open();
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(loadTrainingDay).toHaveBeenCalledTimes(2);
  });

  it("reports a workout that is no longer there", async () => {
    const { open } = setup(vi.fn(async () => null));
    open();
    await vi.waitFor(() => expect(notify).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("completion checkbox of an external activity", () => {
  const practice = {
    ...activity,
    id: "practice",
    type: "sport_practice",
    name: "Futevôlei",
    status: "scheduled",
    plannedStartTime: "12:00",
  } as TrainingCalendarActivityDto;

  function renderPractice(civilDate: string, overrides: Partial<TrainingCalendarActivityDto> = {}) {
    const current = { ...practice, ...overrides };
    const loadTrainingDay = vi.fn(
      async (): Promise<TrainingDayDto | null> =>
        ({ activities: [current] }) as unknown as TrainingDayDto,
    );
    const onTrainingChanged = vi.fn();
    render(
      <TrainingCalendarEvent
        activity={current}
        civilDate={civilDate}
        actions={{} as TrainingDayFormActions}
        loadTrainingDay={loadTrainingDay}
        onTrainingChanged={onTrainingChanged}
      />,
    );
    return { loadTrainingDay, onTrainingChanged };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 15:00 in São Paulo.
    vi.setSystemTime(new Date("2026-11-30T18:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("asks for the record and stays unchecked until it is saved", async () => {
    const { loadTrainingDay, onTrainingChanged } = renderPractice("2026-11-29");
    const checkbox = screen.getByRole("checkbox", { name: "Marcar como feito: Futevôlei" });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    fireEvent.click(await screen.findByRole("button", { name: "close record" }));
    expect(screen.getByRole("checkbox", { name: /Futevôlei/ })).not.toBeChecked();
    expect(onTrainingChanged).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Futevôlei/ }));
    fireEvent.click(await screen.findByRole("button", { name: "save record" }));
    expect(onTrainingChanged).toHaveBeenCalledExactlyOnceWith(["2026-11-29"]);
    expect(loadTrainingDay).toHaveBeenCalledTimes(2);
  });

  it("records an activity from weeks ago", async () => {
    renderPractice("2026-10-12");
    fireEvent.click(screen.getByRole("checkbox", { name: /Futevôlei/ }));
    expect(await screen.findByRole("button", { name: "save record" })).toBeInTheDocument();
  });

  it.each([
    ["a future date", "2026-12-01", "08:00"],
    ["later today", "2026-11-30", "18:00"],
  ])("disables the checkbox on %s", (_, civilDate, plannedStartTime) => {
    const { loadTrainingDay } = renderPractice(civilDate, { plannedStartTime });
    const checkbox = screen.getByRole("checkbox", { name: /Futevôlei/ });
    expect(checkbox).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(checkbox);
    expect(loadTrainingDay).not.toHaveBeenCalled();
  });

  it("keeps a recorded activity checked", () => {
    const { loadTrainingDay } = renderPractice("2026-11-29", { status: "completed" });
    const checkbox = screen.getByRole("checkbox", { name: "Feito: Futevôlei" });
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(loadTrainingDay).not.toHaveBeenCalled();
  });

  it("does not offer the checkbox for a guided activity", () => {
    renderPractice("2026-11-29", { type: "structured_training" });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("offers the checkbox for a mobility without a session", async () => {
    renderPractice("2026-11-29", { type: "mobility", hasSession: false });
    fireEvent.click(screen.getByRole("checkbox", { name: /Futevôlei/ }));
    expect(await screen.findByRole("button", { name: "save record" })).toBeInTheDocument();
  });

  it("does not offer the checkbox for a mobility with a session", () => {
    renderPractice("2026-11-29", { type: "mobility", hasSession: true });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
