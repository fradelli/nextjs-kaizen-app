import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { queryDay, queryWorkout, notFound } = vi.hoisted(() => ({
  queryDay: vi.fn(),
  queryWorkout: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("not found");
  }),
}));

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/features/training/data/training-queries", () => ({
  queryFixedWorkspaceTrainingDayPage: queryDay,
  queryActivityWorkout: queryWorkout,
}));
vi.mock("@/features/training/application/resolve-training-day-date", () => ({
  resolveTrainingDayDate: () => ({ status: "valid", civilDate: "2026-09-17" }),
}));
vi.mock("@/app/workout/workout-run-actions", () => ({
  startWorkoutAction: vi.fn(),
  updateWorkoutRun: vi.fn(),
}));
vi.mock("@/app/programs/program-editor-data", () => ({ loadProgramEditor: vi.fn() }));
vi.mock("@/app/programs/training-plan-actions", () => ({
  renameTrainingWorkoutAction: vi.fn(),
  saveTrainingPlanAction: vi.fn(),
}));
vi.mock("@/app/workout/training-actions", () => ({
  addTrainingActivityAction: vi.fn(),
  controlTrainingActivityAction: vi.fn(),
  deleteTrainingActivityAction: vi.fn(),
  saveTrainingActivityExerciseAction: vi.fn(),
  updateTrainingActivityAction: vi.fn(),
}));

vi.mock("@/features/training/ui/components/scheduled-workout/scheduled-workout", () => ({
  ScheduledWorkout: (props: {
    activity: { id: string };
    civilDate: string;
    workout: { name: string };
  }) => <p>{`${props.activity.id} em ${props.civilDate}: ${props.workout.name}`}</p>,
}));
vi.mock(
  "@/features/training/ui/components/training-day-page/components/training-activity-card/training-activity-card",
  () => ({
    TrainingInlineActivityCard: (props: { activity: { id: string } }) => <p>{props.activity.id}</p>,
  }),
);

import TrainingDetailPage from "@/app/workout/activity/[occurrenceKey]/page";
import { cleanup, render, screen } from "./support/render-localized";

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("workout detail route", () => {
  it("opens a preparation-only routine through the same detail route as structured training", async () => {
    queryDay.mockResolvedValue({
      status: "ready",
      day: {
        activities: [
          {
            id: "warmup",
            type: "mobility",
            structured: null,
            preparationSession: { sessionId: "preparation" },
          },
        ],
      },
    });
    await expect(
      TrainingDetailPage({
        params: Promise.resolve({ occurrenceKey: "warmup" }),
        searchParams: Promise.resolve({ date: "2026-09-17" }),
      }),
    ).resolves.toBeTruthy();
    expect(notFound).not.toHaveBeenCalled();
  });

  it("keeps ordinary sports without a session outside the exercise detail route", async () => {
    queryDay.mockResolvedValue({
      status: "ready",
      day: {
        activities: [
          { id: "sport", type: "sport_practice", structured: null, preparationSession: null },
        ],
      },
    });
    await expect(
      TrainingDetailPage({
        params: Promise.resolve({ occurrenceKey: "sport" }),
        searchParams: Promise.resolve({ date: "2026-09-17" }),
      }),
    ).rejects.toThrow("not found");
  });

  it("shows the workout as a page, without a dialog or a copy of the schedule", async () => {
    queryDay.mockResolvedValue({
      status: "ready",
      day: {
        activities: [
          { id: "push", status: "completed", structured: { main: {} }, preparationSession: null },
        ],
      },
    });
    queryWorkout.mockResolvedValue({ id: "push-session", name: "Treino A" });
    render(
      await TrainingDetailPage({
        params: Promise.resolve({ occurrenceKey: "push" }),
        searchParams: Promise.resolve({ date: "2026-09-17" }),
      }),
    );
    expect(screen.getByText("push em 2026-09-17: Treino A")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(queryDay).toHaveBeenCalledExactlyOnceWith("2026-09-17");
  });
});
