import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { back, push, queryDay } = vi.hoisted(() => ({
  back: vi.fn(),
  push: vi.fn(),
  queryDay: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  useRouter: () => ({ back, push }),
}));
vi.mock("@/app/workout/page", () => ({ default: () => <p>Agenda</p> }));
vi.mock("@/app/workout/training-actions", () => ({
  addTrainingActivityAction: vi.fn(),
  controlTrainingActivityAction: vi.fn(),
  deleteTrainingActivityAction: vi.fn(),
  saveTrainingActivityExerciseAction: vi.fn(),
  updateTrainingActivityAction: vi.fn(),
}));
vi.mock("@/features/training/data/training-queries", () => ({
  queryFixedWorkspaceTrainingDayPage: queryDay,
}));
vi.mock(
  "@/features/training/ui/components/training-day-page/components/training-activity-card/training-activity-card",
  async () => {
    const { useContext } = await import("react");
    const { TrainingWorkoutOverlayContext } =
      await import("@/features/training/ui/components/training-workout-overlay/training-workout-overlay.context");
    return {
      TrainingInlineActivityCard: function ActivityCard({
        activity,
        autoStart,
      }: {
        activity: { id: string };
        autoStart: boolean;
      }) {
        const closeOverlay = useContext(TrainingWorkoutOverlayContext);
        return (
          <button type="button" data-autostart={autoStart} onClick={() => closeOverlay?.()}>
            {`Voltar de ${activity.id}`}
          </button>
        );
      },
    };
  },
);

import InterceptedWorkout from "@/app/@workout/(.)workout/activity/[occurrenceKey]/page";
import TrainingDetailPage from "@/app/workout/activity/[occurrenceKey]/page";
import { cleanup, fireEvent, render, screen } from "./support/render-localized";

const civilDate = "2026-09-17";

function routeProps(occurrenceKey = "push", start?: string) {
  return {
    params: Promise.resolve({ occurrenceKey }),
    searchParams: Promise.resolve({ date: civilDate, start }),
  };
}

beforeEach(() => {
  queryDay.mockResolvedValue({
    status: "ready",
    day: { activities: [{ id: "push", structured: {}, preparationSession: null }] },
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("workout detail over another page", () => {
  it("goes back to the page it was opened from, by the back button and by Escape", async () => {
    render(await InterceptedWorkout(routeProps()));

    fireEvent.click(screen.getByRole("button", { name: "Voltar de push" }));
    // A second request before the page changes would leave one more page.
    fireEvent.click(screen.getByRole("button", { name: "Voltar de push" }));
    expect(back).toHaveBeenCalledTimes(1);
    cleanup();

    render(await InterceptedWorkout(routeProps()));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(back).toHaveBeenCalledTimes(2);
    expect(push).not.toHaveBeenCalled();
  });

  it("opens a single dialog without a second copy of the schedule", async () => {
    render(await InterceptedWorkout(routeProps("push", "1")));

    expect(screen.getAllByRole("dialog", { hidden: true })).toHaveLength(1);
    expect(screen.queryByText("Agenda")).toBeNull();
    expect(queryDay).toHaveBeenCalledExactlyOnceWith(civilDate);
    expect(screen.getByRole("button", { name: "Voltar de push" })).toHaveAttribute(
      "data-autostart",
      "true",
    );
  });

  it("is not found when the day does not have the workout", async () => {
    await expect(InterceptedWorkout(routeProps("missing"))).rejects.toThrow("not found");
  });
});

describe("workout detail opened by its address", () => {
  it("shows the workout over the schedule and goes back to its day", async () => {
    render(await TrainingDetailPage(routeProps()));

    expect(screen.getByText("Agenda")).toBeInTheDocument();
    expect(screen.getAllByRole("dialog", { hidden: true })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Voltar de push" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(push.mock.calls).toEqual([
      [`/workout?date=${civilDate}`],
      [`/workout?date=${civilDate}`],
    ]);
    expect(back).not.toHaveBeenCalled();
  });
});
