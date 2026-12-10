import { describe, expect, it, vi } from "vitest";

import type { TrainingPlanSummarySnapshot } from "../domain/training-day.types";
import { listTrainingPlans } from "./list-training-plans";

const summary = (planId: string, version: string, active = false): TrainingPlanSummarySnapshot => ({
  databaseId: `${planId}@${version}`,
  planId,
  version,
  workoutCount: 3,
  active,
});

describe("listTrainingPlans", () => {
  it("lists the active plan first and then the newest plans and versions", async () => {
    const repository = {
      listTrainingPlans: vi.fn(async () => [
        summary("performance_2026_08_v1", "1.0.0"),
        summary("training_2026_09_v1", "1.0.0"),
        summary("performance_2026_08_v2", "2.1.0", true),
        summary("training_2026_09_v1", "1.10.0"),
        summary("training_2026_09_v1", "1.9.0"),
      ]),
      findTrainingPlanVersion: vi.fn(),
    };

    const plans = await listTrainingPlans({ repository, environment: "local" });

    expect(repository.listTrainingPlans).toHaveBeenCalledWith("local");
    expect(plans.map((plan) => `${plan.planId}@${plan.version}:${plan.active}`)).toEqual([
      "performance_2026_08_v2@2.1.0:true",
      "training_2026_09_v1@1.10.0:false",
      "training_2026_09_v1@1.9.0:false",
      "training_2026_09_v1@1.0.0:false",
      "performance_2026_08_v1@1.0.0:false",
    ]);
    expect(plans[0]).toEqual({
      id: "performance_2026_08_v2@2.1.0",
      planId: "performance_2026_08_v2",
      version: "2.1.0",
      workoutCount: 3,
      active: true,
    });
  });
});
