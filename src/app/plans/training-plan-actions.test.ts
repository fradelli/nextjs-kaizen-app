import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertSameOriginRequest: vi.fn(),
  revalidatePath: vi.fn(),
  saveTrainingPlan: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/security/request-origin", () => ({
  assertSameOriginRequest: mocks.assertSameOriginRequest,
  InvalidRequestOriginError: class InvalidRequestOriginError extends Error {},
}));
vi.mock("@/lib/db/client", () => ({ getDatabaseClient: () => ({}) }));
vi.mock("@/lib/env/server", () => ({ getServerEnvironment: () => ({ APP_ENV: "local" }) }));
vi.mock("@/lib/security/workspace", () => ({
  resolveFixedWorkspace: () => ({ workspaceId: "server-workspace" }),
}));
vi.mock("@/features/training/application/save-training-plan", () => ({
  saveTrainingPlan: mocks.saveTrainingPlan,
}));

import { InvalidRequestOriginError } from "@/lib/security/request-origin";
import { saveTrainingPlanAction } from "./training-plan-actions";

const input = {
  planId: "0b9f1f0e-3a55-4f2b-9d7e-8f6c1b2a3c4d",
  expectedRevision: null,
  idempotencyKey: "5d3c2b1a-0f9e-4d8c-b7a6-958473625140",
  composition: { name: "Força na areia", workouts: [] },
};

describe("saveTrainingPlanAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saves with the server workspace and refreshes the plan pages", async () => {
    mocks.saveTrainingPlan.mockResolvedValue({
      status: "saved",
      planId: input.planId,
      revision: 1,
      planVersionId: "version-1",
    });

    await expect(saveTrainingPlanAction(input)).resolves.toMatchObject({ status: "saved" });

    const [dependencies, command] = mocks.saveTrainingPlan.mock.calls[0]!;
    expect(dependencies.resolveWorkspace()).toEqual({ workspaceId: "server-workspace" });
    expect(dependencies.environment).toBe("local");
    expect(command).toEqual(input);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/plans");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/plans/version-1");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/training");
  });

  it("refuses a workspace, an unknown field, or another origin without saving", async () => {
    for (const payload of [
      { ...input, workspaceId: "client-workspace" },
      { ...input, composition: { ...input.composition, workspace_id: "x" } },
      { ...input, expectedRevision: "1" },
      null,
    ])
      await expect(saveTrainingPlanAction(payload)).resolves.toMatchObject({ status: "invalid" });

    mocks.assertSameOriginRequest.mockImplementationOnce(() => {
      throw new InvalidRequestOriginError();
    });
    await expect(saveTrainingPlanAction(input)).resolves.toEqual({
      status: "invalid",
      issues: [{ itemId: null, field: "origin", code: "invalid" }],
    });
    expect(mocks.saveTrainingPlan).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
