import { describe, expect, it, vi } from "vitest";

import {
  activateTrainingPlan,
  deleteTrainingPlan,
  renameTrainingPlan,
  renameTrainingWorkout,
  orderTrainingPlans,
} from "./manage-training-plans";

const planVersionId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";
const workspaceId = "00000000-0000-4000-8000-000000000001";

function dependencies() {
  return {
    repository: {
      renameTrainingPlan: vi.fn(async () => ({ status: "saved" as const })),
      renameTrainingWorkout: vi.fn(async () => ({ status: "saved" as const })),
      activateTrainingPlanVersion: vi.fn(async () => ({ status: "saved" as const })),
      deleteTrainingPlan: vi.fn(async () => ({ status: "saved" as const })),
      orderTrainingPlans: vi.fn(async () => ({ status: "saved" as const })),
    },
    resolveWorkspace: () => ({ workspaceId }),
  };
}

describe("orderTrainingPlans", () => {
  it("saves the order in the server workspace, and refuses a repeated plan or a malformed ID", async () => {
    const deps = dependencies();
    const input = { planIds: ["b", "a"], activate: planVersionId };
    await expect(orderTrainingPlans(deps, input)).resolves.toEqual({ status: "saved" });
    expect(deps.repository.orderTrainingPlans).toHaveBeenCalledExactlyOnceWith({
      workspaceId,
      ...input,
    });
    for (const wrong of [
      { planIds: ["a", "a"], activate: null },
      { planIds: ["a"], activate: "x" },
    ])
      await expect(orderTrainingPlans(deps, wrong)).resolves.toMatchObject({ status: "invalid" });
    expect(deps.repository.orderTrainingPlans).toHaveBeenCalledOnce();
  });
});

describe("renameTrainingPlan", () => {
  it("saves the trimmed name with single spaces in the server workspace", async () => {
    const deps = dependencies();

    await expect(
      renameTrainingPlan(deps, { planVersionId, name: "  Treino   de força " }),
    ).resolves.toEqual({ status: "saved" });
    expect(deps.repository.renameTrainingPlan).toHaveBeenCalledWith({
      workspaceId,
      planVersionId,
      name: "Treino de força",
    });
  });

  it("rejects an empty or too long name and a malformed plan ID without writing", async () => {
    const deps = dependencies();

    await expect(renameTrainingPlan(deps, { planVersionId, name: "   " })).resolves.toEqual({
      status: "invalid",
      field: "name",
    });
    await expect(
      renameTrainingPlan(deps, { planVersionId, name: "a".repeat(81) }),
    ).resolves.toEqual({ status: "invalid", field: "name" });
    await expect(
      renameTrainingPlan(deps, { planVersionId: "training_2026_09_v1", name: "Força" }),
    ).resolves.toEqual({ status: "invalid", field: "planVersionId" });
    expect(deps.repository.renameTrainingPlan).not.toHaveBeenCalled();
  });
});

describe("renameTrainingWorkout", () => {
  it("saves the trimmed workout name in the server workspace", async () => {
    const deps = dependencies();

    await expect(
      renameTrainingWorkout(deps, { planVersionId, sessionId: "push", name: " Treino   A " }),
    ).resolves.toEqual({ status: "saved" });
    expect(deps.repository.renameTrainingWorkout).toHaveBeenCalledWith({
      workspaceId,
      planVersionId,
      sessionId: "push",
      name: "Treino A",
    });
  });

  it("rejects a bad name, plan ID, or workout ID without writing", async () => {
    const deps = dependencies();

    await expect(
      renameTrainingWorkout(deps, { planVersionId, sessionId: "push", name: " " }),
    ).resolves.toEqual({ status: "invalid", field: "name" });
    await expect(
      renameTrainingWorkout(deps, { planVersionId, sessionId: "push", name: "a".repeat(81) }),
    ).resolves.toEqual({ status: "invalid", field: "name" });
    await expect(
      renameTrainingWorkout(deps, { planVersionId, sessionId: "", name: "Treino A" }),
    ).resolves.toEqual({ status: "invalid", field: "sessionId" });
    await expect(
      renameTrainingWorkout(deps, { planVersionId: "x", sessionId: "push", name: "Treino A" }),
    ).resolves.toEqual({ status: "invalid", field: "planVersionId" });
    expect(deps.repository.renameTrainingWorkout).not.toHaveBeenCalled();
  });
});

describe("activateTrainingPlan", () => {
  it("activates the version in the given environment for the server workspace", async () => {
    const deps = dependencies();

    await expect(activateTrainingPlan(deps, { planVersionId })).resolves.toEqual({
      status: "saved",
    });
    expect(deps.repository.activateTrainingPlanVersion).toHaveBeenCalledWith({
      workspaceId: deps.resolveWorkspace().workspaceId,
      planVersionId,
    });
  });

  it("rejects a malformed plan ID without writing", async () => {
    const deps = dependencies();

    await expect(activateTrainingPlan(deps, { planVersionId: "not-a-uuid" })).resolves.toEqual({
      status: "invalid",
      field: "planVersionId",
    });
    expect(deps.repository.activateTrainingPlanVersion).not.toHaveBeenCalled();
  });
});

describe("deleteTrainingPlan", () => {
  it("deletes in the server workspace and refuses a malformed plan ID without writing", async () => {
    const deps = dependencies();

    await expect(deleteTrainingPlan(deps, { planVersionId })).resolves.toEqual({ status: "saved" });
    expect(deps.repository.deleteTrainingPlan).toHaveBeenCalledWith({ workspaceId, planVersionId });
    await expect(deleteTrainingPlan(deps, { planVersionId: "plan" })).resolves.toEqual({
      status: "invalid",
      field: "planVersionId",
    });
    expect(deps.repository.deleteTrainingPlan).toHaveBeenCalledTimes(1);
  });
});
