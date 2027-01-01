import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { saveTrainingActivityExercise } = vi.hoisted(() => ({
  saveTrainingActivityExercise: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock("@/lib/security/request-origin", () => ({
  assertSameOriginRequest: vi.fn(),
  InvalidRequestOriginError: class extends Error {},
}));
vi.mock("@/lib/db/client", () => ({ getDatabaseClient: vi.fn() }));
vi.mock("@/lib/security/workspace", () => ({
  resolveFixedWorkspace: () => ({ workspaceId: "workspace" }),
}));
vi.mock("@/features/training/data/prisma-training-repository", () => ({
  PrismaTrainingRepository: class {
    saveTrainingActivityExercise = saveTrainingActivityExercise;
  },
}));

import { saveTrainingActivityExerciseAction } from "./training-actions";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-09-13T15:00:00Z"), toFake: ["Date"] });
  saveTrainingActivityExercise.mockResolvedValue({ status: "saved", revision: 1 });
});
afterEach(() => vi.useRealTimers());

it("passes the time of each set of a correction to the repository", async () => {
  const formData = new FormData();
  const fields = {
    civilDate: "2026-09-13",
    activityId: "0b0f6a52-2d8a-4c0e-9f43-0d5b1c5c7a11",
    sessionId: "main",
    exerciseId: "run",
    role: "main",
    completed: "true",
    comment: "",
    expectedRevision: "0",
    sets: JSON.stringify([
      {
        setNumber: 1,
        kind: "work",
        confirmed: true,
        value: 400,
        leftValue: null,
        rightValue: null,
        durationSeconds: 120,
        directionValues: {},
        loadKg: null,
      },
    ]),
  };
  for (const [name, value] of Object.entries(fields)) formData.set(name, value);

  await expect(
    saveTrainingActivityExerciseAction({ status: "idle" }, formData),
  ).resolves.toMatchObject({ status: "saved" });
  expect(saveTrainingActivityExercise).toHaveBeenCalledWith(
    expect.objectContaining({
      sets: [expect.objectContaining({ setNumber: 1, durationSeconds: 120 })],
    }),
  );
});
