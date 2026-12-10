import { describe, expect, it } from "vitest";

import { resolveScheduledTrainingStarts } from "./resolve-scheduled-training-starts";
import type { TrainingActivityDto, TrainingDayDto } from "./training-dto";

function activity(
  id: string,
  sessionId: string | null,
  status: TrainingActivityDto["status"] = "scheduled",
): TrainingActivityDto {
  return {
    id,
    status,
    type: sessionId ? "structured_training" : "sport_practice",
    structured: sessionId ? { main: { sessionId }, preparation: null } : null,
  } as unknown as TrainingActivityDto;
}

function day(activities: TrainingActivityDto[]): TrainingDayDto {
  return {
    state: "unavailable",
    civilDate: "2026-12-04",
    reason: "active_plan_not_found",
    activities,
  } as unknown as TrainingDayDto;
}

describe("resolveScheduledTrainingStarts", () => {
  it("maps each unfinished plan workout of the day to its first occurrence", () => {
    expect(
      resolveScheduledTrainingStarts(
        day([
          activity("done", "push", "completed"),
          activity("skipped", "pull", "skipped"),
          activity("morning", "lower"),
          activity("evening", "lower"),
          activity("game", null),
          activity("push-later", "push"),
        ]),
      ),
    ).toEqual({
      lower: { activityId: "morning", civilDate: "2026-12-04" },
      push: { activityId: "push-later", civilDate: "2026-12-04" },
    });
  });

  it("offers nothing when every workout of the day is finished", () => {
    expect(resolveScheduledTrainingStarts(day([activity("done", "push", "completed")]))).toEqual(
      {},
    );
  });
});
