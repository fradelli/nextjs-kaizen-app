import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import type { TrainingWorkoutStartAction } from "../../training-action.types";
import { TrainingWorkoutStart } from "./training-workout-start";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const started = {
  status: "started",
  activityId: "activity-1",
  civilDate: "2026-12-04" as never,
  created: true,
} as const;

function clickStart() {
  fireEvent.click(screen.getByRole("button", { name: "Iniciar treino" }));
}

describe("TrainingWorkoutStart", () => {
  it("starts at once, without a dialog, and opens the workout already running", async () => {
    const action = vi.fn<TrainingWorkoutStartAction>(async () => started);
    render(<TrainingWorkoutStart sessionId="t1" scheduledStart={null} action={action} />);

    clickStart();
    expect(screen.queryByRole("dialog")).toBeNull();

    await waitFor(() =>
      expect(navigation.push).toHaveBeenCalledWith(
        "/workout/activity/activity-1?date=2026-12-04&start=1",
      ),
    );
    const formData = action.mock.calls[0]![1];
    expect([...formData.keys()]).toEqual(["sessionId", "requestId"]);
    expect(formData.get("sessionId")).toBe("t1");
    expect(formData.get("requestId")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("shows the error of a lost response and repeats the same request", async () => {
    const action = vi
      .fn<TrainingWorkoutStartAction>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(started);
    render(<TrainingWorkoutStart sessionId="t1" scheduledStart={null} action={action} />);

    clickStart();
    expect(
      await screen.findByText(
        "Não foi possível confirmar o salvamento. Confira a agenda antes de tentar novamente.",
      ),
    ).toBeVisible();
    expect(navigation.push).not.toHaveBeenCalled();
    clickStart();
    await waitFor(() => expect(navigation.push).toHaveBeenCalledOnce());

    expect(action.mock.calls[1]![1].get("requestId")).toBe(
      action.mock.calls[0]![1].get("requestId"),
    );
  });

  it("opens the workout already on today's schedule", () => {
    render(
      <TrainingWorkoutStart
        sessionId="t1"
        scheduledStart={{ activityId: "activity-2", civilDate: "2026-12-04" as never }}
        action={vi.fn()}
      />,
    );
    expect(screen.getByRole("link", { name: "Iniciar treino" })).toHaveAttribute(
      "href",
      "/workout/activity/activity-2?date=2026-12-04&start=1",
    );
  });
});
