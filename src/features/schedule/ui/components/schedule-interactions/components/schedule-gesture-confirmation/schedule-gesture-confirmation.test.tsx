import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../../../tests/support/render-localized";
import type { ScheduleActivity } from "../../../schedule-workspace/schedule-workspace.types";
import { dayMinute } from "../../schedule-interactions.utils";
import { ScheduleGestureConfirmation } from "./schedule-gesture-confirmation";

const state = vi.hoisted(() => ({
  pending: false,
  saveMutation: vi.fn(),
}));
vi.mock("../../../schedule-workspace/schedule-workspace", () => ({ useScheduleData: () => state }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const origin = dayMinute("2026-11-30");
const activity: ScheduleActivity = {
  id: "parent",
  title: "Work",
  revision: 4,
  startsAt: "2026-11-30T12:00:00.000Z",
  endsAt: "2026-11-30T15:00:00.000Z",
  scheduledDate: null,
  parentActivityId: null,
  tagId: null,
  colorKey: null,
  linkedCount: 1,
};
describe("gesture confirmation", () => {
  it("saves a move only after the confirmation", async () => {
    const close = vi.fn();
    state.saveMutation.mockResolvedValue({ status: "saved" });
    render(
      <ScheduleGestureConfirmation
        intent={{ kind: "move", activity, start: origin + 600, end: origin + 780 }}
        close={close}
      />,
    );
    expect(screen.getByText("2026-11-30 10:00 → 2026-11-30 13:00")).toBeInTheDocument();
    expect(state.saveMutation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.saveMutation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "move_activity", expectedRevision: 4, policy: "keep" }),
    );
  });

  it("keeps a failed change open and retries the same command", async () => {
    const close = vi.fn();
    state.saveMutation.mockResolvedValueOnce(null).mockResolvedValueOnce({ status: "saved" });
    render(
      <ScheduleGestureConfirmation
        intent={{ kind: "move", activity, start: origin + 600, end: origin + 780 }}
        close={close}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("O salvamento não foi confirmado");
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.saveMutation.mock.calls[0]).toEqual(state.saveMutation.mock.calls[1]);
  });
});
