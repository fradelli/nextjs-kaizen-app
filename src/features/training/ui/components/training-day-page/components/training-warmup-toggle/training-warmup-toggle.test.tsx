import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../../../tests/support/render-localized";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingFormAction } from "@/features/training/ui/training-action.types";
import { TrainingWarmupToggle } from "./training-warmup-toggle";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const exercise = {
  exerciseId: "warmup",
  status: "pending",
  comment: null,
  revision: 2,
  sets: [],
  setPrescriptions: [],
} as unknown as TrainingDayExerciseDto;

function renderToggle(action: TrainingFormAction) {
  render(
    <TrainingWarmupToggle
      civilDate="2026-10-26"
      activityId="activity"
      sessionId="session"
      exercise={exercise}
      action={action}
    />,
  );
  fireEvent.click(screen.getByRole("switch", { name: "Marcar aquecimento como feito" }));
}

describe("TrainingWarmupToggle", () => {
  it("sends the new state with the revision on screen and refreshes after saving", async () => {
    const action = vi.fn<TrainingFormAction>(async () => ({ status: "saved", revision: 3 }));
    renderToggle(action);
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(action.mock.calls[0][1].get("completed")).toBe("true");
    expect(action.mock.calls[0][1].get("expectedRevision")).toBe("2");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    [
      "a conflict",
      async () => ({
        status: "conflict" as const,
        message: "Este registro foi alterado em outra aba. Recarregue antes de tentar novamente.",
      }),
      "Este registro foi alterado em outra aba.",
    ],
    [
      "a failed connection",
      async () => {
        throw new Error("offline");
      },
      "Não foi possível confirmar o salvamento.",
    ],
  ])("explains why the switch went back after %s", async (_, action, message) => {
    renderToggle(action);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("switch")).not.toBeChecked();
    expect(screen.getByRole("switch")).toBeEnabled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
