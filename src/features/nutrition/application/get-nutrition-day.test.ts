import { describe, expect, it, vi } from "vitest";

import { getNutritionDay } from "./get-nutrition-day";

function setup() {
  const repository = { findNutritionDay: vi.fn().mockResolvedValue({ status: "no_plan" }) };
  return {
    repository,
    resolveWorkspace: () => ({ workspaceId: "workspace" }),
    now: () => new Date("2026-12-22T15:00:00Z"),
  };
}

describe("getNutritionDay", () => {
  it("reads the asked date in the server workspace", async () => {
    const dependencies = setup();
    await getNutritionDay(dependencies, { civilDate: "2026-12-20" });
    expect(dependencies.repository.findNutritionDay).toHaveBeenCalledWith({
      workspaceId: "workspace",
      civilDate: "2026-12-20",
      today: "2026-12-22",
    });
  });

  it.each([null, undefined, "", "2026-13-01", "hoje"])("opens today for %s", async (civilDate) => {
    const dependencies = setup();
    await getNutritionDay(dependencies, { civilDate });
    expect(dependencies.repository.findNutritionDay.mock.calls[0]![0].civilDate).toBe("2026-12-22");
  });
});
