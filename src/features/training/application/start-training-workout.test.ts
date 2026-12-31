import { describe, expect, it, vi } from "vitest";

import { startTrainingWorkout } from "./start-training-workout";
import type { StartTrainingWorkoutResult } from "./training-mutation.types";

const input = {
  activityId: "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11",
  civilDate: "2026-12-04",
  sessionId: "push",
  planRevision: 3,
  startedAt: "2026-12-05T02:53:00.000Z",
};

function start(now: string, startedAt = input.startedAt) {
  const repository = {
    startTrainingWorkout: vi.fn(async (): Promise<StartTrainingWorkoutResult> => ({
      status: "changed",
    })),
  };
  const result = startTrainingWorkout(
    {
      repository,
      resolveWorkspace: () => ({ workspaceId: "workspace" }),
      now: () => new Date(now),
    },
    { ...input, startedAt },
  );
  return { repository, result };
}

describe("startTrainingWorkout", () => {
  it("uses the day and the minute of the press in São Paulo, however late it arrives", async () => {
    const { repository, result } = start("2026-12-07T12:00:00.000Z");
    await result;
    expect(repository.startTrainingWorkout).toHaveBeenCalledWith({
      ...input,
      workspaceId: "workspace",
      startedOn: { civilDate: "2026-12-04", minute: 23 * 60 + 53 },
    });
  });

  it.each([
    ["older than a week", "2026-12-13T00:00:00.000Z", input.startedAt],
    ["in the future", "2026-12-05T02:50:00.000Z", input.startedAt],
    ["that is not a date", "2026-12-05T02:50:00.000Z", "never"],
  ])("rejects a start %s", async (_case, now, startedAt) => {
    const { repository, result } = start(now, startedAt);
    await expect(result).resolves.toMatchObject({ status: "invalid" });
    expect(repository.startTrainingWorkout).not.toHaveBeenCalled();
  });
});
