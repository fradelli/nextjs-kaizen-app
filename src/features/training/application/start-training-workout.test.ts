import { describe, expect, it, vi } from "vitest";

import { startTrainingWorkout } from "./start-training-workout";

describe("startTrainingWorkout", () => {
  it("starts on today's civil date in São Paulo at the current minute", async () => {
    const repository = {
      startTrainingWorkout: vi.fn(async () => ({
        status: "started" as const,
        activityId: "activity",
        civilDate: "2026-12-04" as never,
        created: true,
      })),
    };

    await startTrainingWorkout(
      {
        repository,
        resolveWorkspace: () => ({ workspaceId: "workspace" }),
        now: () => new Date("2026-12-05T02:53:00.000Z"),
      },
      {
        environment: "local",
        sessionId: "push",
        preparationSessionId: null,
        requestId: "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11",
      },
    );

    expect(repository.startTrainingWorkout).toHaveBeenCalledWith({
      environment: "local",
      sessionId: "push",
      preparationSessionId: null,
      requestId: "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11",
      workspaceId: "workspace",
      civilDate: "2026-12-04",
      currentMinute: 23 * 60 + 53,
    });
  });
});
