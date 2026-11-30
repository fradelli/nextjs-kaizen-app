import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "../../../../../../tests/support/render-localized";
import { monday, reservationFixture } from "../../../../../../tests/support/schedule-fixtures";
import { indexSchedule } from "../schedule-workspace/schedule-workspace.index";
import { ScheduleReservationCard } from "./schedule-reservation-card";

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
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const reservation = reservationFixture();

describe("reservation card", () => {
  it("completes the shared task and opens its reservation", () => {
    state.index = indexSchedule({ activities: [], reservations: [reservation] });
    render(<ScheduleReservationCard reservation={reservation} date={monday} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(state.submit).toHaveBeenCalledWith(
      { kind: "complete", todoId: "task", expectedRevision: 2, completed: true },
      false,
    );
    fireEvent.click(screen.getByRole("button", { name: /Review/ }));
    expect(state.edit).toHaveBeenCalledWith({ kind: "reserve", id: "reservation" });
  });

  it("uses the current task rather than stale calendar data", () => {
    state.index = indexSchedule({
      activities: [],
      reservations: [{ ...reservation, title: "Updated task", completed: true }],
    });
    render(<ScheduleReservationCard reservation={reservation} date={monday} />);
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByText("Updated task")).toBeInTheDocument();
  });
});
