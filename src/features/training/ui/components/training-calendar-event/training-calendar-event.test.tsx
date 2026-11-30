import { afterEach, describe, expect, it, vi } from "vitest";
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
