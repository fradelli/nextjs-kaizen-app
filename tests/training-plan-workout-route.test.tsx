import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  trainingPlanDetailFixture,
  trainingPlanWorkoutFixture,
} from "./unit/fixtures/training-plan-detail.fixture";

const { queryWorkout, queryStarts, redirect } = vi.hoisted(() => ({
  queryWorkout: vi.fn(),
  queryStarts: vi.fn(),
  redirect: vi.fn((href: string) => {
    throw new Error(`redirect ${href}`);
  }),
}));

vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));
vi.mock("@/features/training/data/training-queries", () => ({
  queryTrainingPlanWorkout: queryWorkout,
  queryTodayScheduledTrainingStarts: queryStarts,
}));
vi.mock("@/app/programs/training-start-actions", () => ({ startTrainingWorkoutAction: vi.fn() }));

import PlanWorkoutPage from "@/app/programs/[planId]/[sessionId]/page";

const planId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";
const scheduledStart = { activityId: "activity-1", civilDate: "2026-12-22" };

function open(from: string | string[] | undefined) {
  return PlanWorkoutPage({
    params: Promise.resolve({ planId, sessionId: "t1" }),
    searchParams: Promise.resolve(from === undefined ? {} : { from }),
  });
}

const otherOrigins = [
  undefined,
  "",
  "https://evil",
  "//evil",
  "/training",
  ["training", "training"],
  ["https://evil", "training"],
];

beforeEach(() => {
  vi.clearAllMocks();
  queryWorkout.mockResolvedValue(trainingPlanWorkoutFixture());
  queryStarts.mockResolvedValue({ t1: scheduledStart });
});

describe("plan workout route", () => {
  it("knows it was opened from the training page and keeps today's scheduled start", async () => {
    const page = await open("training");
    expect(page.props).toMatchObject({ origin: "training", scheduledStart });
  });

  it.each(otherOrigins)("goes back to the plan for the origin %j", async (from) => {
    expect((await open(from)).props.origin).toBe("plan");
  });

  describe("on an earlier composition", () => {
    beforeEach(() => {
      queryWorkout.mockResolvedValue(
        trainingPlanWorkoutFixture(
          "t1",
          trainingPlanDetailFixture({
            versions: [
              { id: "current", version: "revision-1", active: true, current: true },
              { id: planId, version: "1.1.0", active: false, current: false },
            ],
          }),
        ),
      );
    });

    it("redirects to the current one and keeps the training origin", async () => {
      await expect(open("training")).rejects.toThrow("redirect /programs/current/t1?from=training");
    });

    it.each(otherOrigins)("drops the origin %j", async (from) => {
      await expect(open(from)).rejects.toThrow(/^redirect \/programs\/current\/t1$/);
    });
  });
});
