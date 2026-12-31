import { describe, expect, it, vi } from "vitest";

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((href: string) => {
    throw new Error(`redirect ${href}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect }));

import PlanWorkoutPage from "@/app/programs/[planId]/[sessionId]/page";

const planId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";

function open(from: string | string[] | undefined) {
  return PlanWorkoutPage({
    params: Promise.resolve({ planId, sessionId: "t1" }),
    searchParams: Promise.resolve(from === undefined ? {} : { from }),
  });
}

describe("former plan workout address", () => {
  it("opens the workout screen and keeps the training origin", async () => {
    await expect(open("training")).rejects.toThrow(
      `redirect /programs/${planId}?workout=t1&from=training`,
    );
  });

  it.each([
    undefined,
    "",
    "https://evil",
    "//evil",
    "/training",
    ["training", "training"],
    ["https://evil", "training"],
  ])("drops the origin %j", async (from) => {
    await expect(open(from)).rejects.toThrow(
      new RegExp(`^redirect /programs/${planId}\\?workout=t1$`),
    );
  });
});
