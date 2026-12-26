import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertSameOriginRequest: vi.fn(),
  revalidatePath: vi.fn(),
  saveNutritionPlan: vi.fn(),
  activateNutritionPlan: vi.fn(),
  renameNutritionPlan: vi.fn(),
  deleteNutritionPlan: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/security/request-origin", () => ({
  assertSameOriginRequest: mocks.assertSameOriginRequest,
  InvalidRequestOriginError: class InvalidRequestOriginError extends Error {},
}));
vi.mock("@/lib/db/client", () => ({ getDatabaseClient: () => ({}) }));
vi.mock("@/lib/security/workspace", () => ({
  resolveFixedWorkspace: () => ({ workspaceId: "server-workspace" }),
}));
vi.mock("@/features/nutrition/application/manage-nutrition-plans", () => ({
  saveNutritionPlan: mocks.saveNutritionPlan,
  activateNutritionPlan: mocks.activateNutritionPlan,
  renameNutritionPlan: mocks.renameNutritionPlan,
  deleteNutritionPlan: mocks.deleteNutritionPlan,
}));

import { InvalidRequestOriginError } from "@/lib/security/request-origin";
import {
  activateNutritionPlanAction,
  deleteNutritionPlanAction,
  renameNutritionPlanAction,
  saveNutritionPlanAction,
} from "./nutrition-plan-actions";

const input = {
  planId: "0b9f1f0e-3a55-4f2b-9d7e-8f6c1b2a3c4d",
  expectedRevision: null,
  idempotencyKey: "5d3c2b1a-0f9e-4d8c-b7a6-958473625140",
  composition: { name: "Semana comum", dayTypes: [], meals: [] },
};

describe("nutrition plan actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saves with the server workspace and refreshes the plan pages", async () => {
    mocks.saveNutritionPlan.mockResolvedValue({ status: "saved" });
    await expect(saveNutritionPlanAction(input)).resolves.toEqual({ status: "saved" });
    const [dependencies, command] = mocks.saveNutritionPlan.mock.calls[0]!;
    expect(dependencies.resolveWorkspace()).toEqual({ workspaceId: "server-workspace" });
    expect(command).toEqual(input);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/programs", "layout");
  });

  it("refuses a workspace, an unknown field, or another origin without saving", async () => {
    for (const payload of [
      { ...input, workspaceId: "client-workspace" },
      { ...input, composition: { ...input.composition, workspace_id: "x" } },
      { ...input, expectedRevision: "1" },
      null,
    ])
      await expect(saveNutritionPlanAction(payload)).resolves.toMatchObject({ status: "invalid" });
    mocks.assertSameOriginRequest.mockImplementationOnce(() => {
      throw new InvalidRequestOriginError();
    });
    await expect(saveNutritionPlanAction(input)).resolves.toMatchObject({ status: "invalid" });
    expect(mocks.saveNutritionPlan).not.toHaveBeenCalled();
  });

  it("does not refresh after a failed save", async () => {
    mocks.saveNutritionPlan.mockResolvedValue({ status: "conflict", currentRevision: 2 });
    await saveNutritionPlanAction(input);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("activates with the server workspace and refuses anything else", async () => {
    mocks.activateNutritionPlan.mockResolvedValue({ status: "saved" });
    const planVersionId = input.planId;
    await expect(activateNutritionPlanAction({ planVersionId })).resolves.toEqual({
      status: "saved",
    });
    expect(mocks.activateNutritionPlan.mock.calls[0]![1]).toEqual({ planVersionId });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/nutrition");
    for (const payload of [{ planVersionId, workspaceId: "x" }, { planVersionId: "x" }, null])
      await expect(activateNutritionPlanAction(payload)).resolves.toEqual({ status: "invalid" });
    mocks.assertSameOriginRequest.mockImplementationOnce(() => {
      throw new InvalidRequestOriginError();
    });
    await expect(activateNutritionPlanAction({ planVersionId })).resolves.toEqual({
      status: "invalid",
    });
    expect(mocks.activateNutritionPlan).toHaveBeenCalledOnce();
  });

  it("deletes with the server workspace and refuses anything else", async () => {
    mocks.deleteNutritionPlan.mockResolvedValue({ status: "saved" });
    const planVersionId = input.planId;
    await expect(deleteNutritionPlanAction({ planVersionId })).resolves.toEqual({
      status: "saved",
    });
    const [dependencies, command] = mocks.deleteNutritionPlan.mock.calls[0]!;
    expect(dependencies.resolveWorkspace()).toEqual({ workspaceId: "server-workspace" });
    expect(command).toEqual({ planVersionId });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/programs", "layout");
    for (const payload of [{ planVersionId, workspaceId: "x" }, { planVersionId: "x" }, null])
      await expect(deleteNutritionPlanAction(payload)).resolves.toEqual({ status: "invalid" });
    mocks.assertSameOriginRequest.mockImplementationOnce(() => {
      throw new InvalidRequestOriginError();
    });
    await expect(deleteNutritionPlanAction({ planVersionId })).resolves.toEqual({
      status: "invalid",
    });
    expect(mocks.deleteNutritionPlan).toHaveBeenCalledOnce();
  });

  it("does not refresh when the active plan refuses the deletion", async () => {
    mocks.deleteNutritionPlan.mockResolvedValue({ status: "active_plan" });
    await expect(deleteNutritionPlanAction({ planVersionId: input.planId })).resolves.toEqual({
      status: "active_plan",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("renames with a server key and workspace and refuses anything else", async () => {
    mocks.renameNutritionPlan.mockResolvedValue({ status: "saved" });
    const payload = { planVersionId: input.planId, name: "Leve" };
    await expect(renameNutritionPlanAction(payload)).resolves.toEqual({ status: "saved" });
    const [dependencies, command] = mocks.renameNutritionPlan.mock.calls[0]!;
    expect(dependencies.resolveWorkspace()).toEqual({ workspaceId: "server-workspace" });
    expect(command).toEqual({ ...payload, idempotencyKey: expect.any(String) });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/nutrition");
    for (const refused of [{ ...payload, workspaceId: "x" }, { name: "Leve" }, null])
      await expect(renameNutritionPlanAction(refused)).resolves.toEqual({ status: "failed" });
    mocks.assertSameOriginRequest.mockImplementationOnce(() => {
      throw new InvalidRequestOriginError();
    });
    await expect(renameNutritionPlanAction(payload)).resolves.toEqual({ status: "failed" });
    expect(mocks.renameNutritionPlan).toHaveBeenCalledOnce();
  });
});
