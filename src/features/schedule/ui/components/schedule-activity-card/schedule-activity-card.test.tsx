import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "../../../../../../tests/support/render-localized";
import {
  activityFixture,
  monday,
  reservationFixture,
} from "../../../../../../tests/support/schedule-fixtures";
import { indexSchedule } from "../schedule-workspace/schedule-workspace.index";
import { ScheduleActivityCard } from "./schedule-activity-card";

const state = vi.hoisted(() => ({
  index: undefined as unknown,
  pending: false,
  submit: vi.fn(),
  edit: vi.fn(),
}));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleData: () => state,
  useScheduleEditorAction: () => state.edit,
}));
function load(range: Parameters<typeof indexSchedule>[0]) {
  state.index = indexSchedule(range);
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const activity = activityFixture();

describe("activity card", () => {
  it("draws linked items inside the block, opens their editors, and leaves the others out", () => {
    const daily = activityFixture({
      id: "daily",
      title: "Daily",
      endsAt: "2026-11-30T12:15:00.000Z",
      parentActivityId: "block",
    });
    load({
      activities: [
        activity,
        daily,
        { ...daily, id: "early", title: "Early", startsAt: "2026-11-30T11:00:00.000Z" },
      ],
      reservations: [
        reservationFixture(),
        reservationFixture({ id: "late", title: "Late", endsAt: "2026-11-30T16:00:00.000Z" }),
      ],
    });
    render(<ScheduleActivityCard activity={activity} date={monday} />);
    expect(screen.getByText("Review")).toBeInTheDocument();
    expect(screen.queryByText("Early")).not.toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Daily" }));
    expect(state.edit).toHaveBeenCalledExactlyOnceWith({
      kind: "activity",
      id: "daily",
      date: monday,
    });
  });

  it.each(["purple", "lilac", null, "unknown"])("opens with color %s", (colorKey) => {
    load({ activities: [], reservations: [] });
    render(<ScheduleActivityCard activity={{ ...activity, colorKey }} date={monday} />);
    fireEvent.click(screen.getByRole("button", { name: /Work/ }));
    expect(state.edit).toHaveBeenCalledWith({ kind: "activity", id: "block", date: monday });
  });

  it("uses the current title rather than stale calendar data", () => {
    load({ activities: [{ ...activity, title: "Updated" }], reservations: [] });
    render(<ScheduleActivityCard activity={activity} date={monday} />);
    expect(screen.getByText("Updated")).toBeInTheDocument();
    expect(screen.queryByText("Work")).not.toBeInTheDocument();
  });

  it("shows no time for an untimed activity, and keeps a future one active", () => {
    load({ activities: [], reservations: [] });
    render(
      <ScheduleActivityCard
        activity={{ ...activity, startsAt: null, endsAt: null }}
        date="2099-11-17"
      />,
    );
    expect(screen.getByRole("button", { name: "Work" })).toBeInTheDocument();
    expect(screen.getByText("Work").closest("[data-elapsed]")).toBeNull();
  });

  it("shows the incoming item and the side strip, and hides the carried one", () => {
    const daily = activityFixture({ id: "daily", title: "Daily", parentActivityId: "block" });
    load({ activities: [activity, daily], reservations: [] });
    const { container } = render(
      <ScheduleActivityCard
        activity={activity}
        date={monday}
        preview={{
          schedule: { activities: [], reservations: [] },
          activityId: "block",
          mode: "inside",
          carriedId: "daily",
          item: {
            id: "daily",
            title: "Moved",
            startsAt: "2026-11-30T13:30:00.000Z",
            endsAt: "2026-11-30T14:15:00.000Z",
            colorKey: null,
          },
        }}
      />,
    );
    const preview = container.querySelector<HTMLElement>("[data-schedule-preview]")!;
    expect(preview).toHaveTextContent("Moved");
    expect(preview.parentElement).toHaveStyle({ top: "50%", height: "25%" });
    const carried = container.querySelector<HTMLElement>('[data-schedule-activity="daily"]')!;
    expect(carried.parentElement).toHaveAttribute("data-carried");
    expect(container.querySelector('[class*="sideStrip"]')).toBeInTheDocument();
  });
});
