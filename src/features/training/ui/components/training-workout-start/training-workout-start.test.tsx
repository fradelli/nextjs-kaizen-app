import { afterEach, describe, expect, it, vi } from "vitest";

import { trainingPlanDetailFixture } from "../../../../../../tests/unit/fixtures/training-plan-detail.fixture";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import type { TrainingWorkoutStartAction } from "../../training-action.types";
import { TrainingWorkoutStart } from "./training-workout-start";
import { resolveTrainingWorkoutWarmups } from "./training-workout-start.utils";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const plan = trainingPlanDetailFixture();
const push = plan.sessions[0]!;

function renderStart(action: TrainingWorkoutStartAction) {
  const warmups = resolveTrainingWorkoutWarmups(plan, push);
  return render(
    <TrainingWorkoutStart
      sessionId={push.sessionId}
      sessionName={push.name}
      scheduledStart={null}
      warmups={warmups.warmups}
      suggestedWarmupId={warmups.suggestedWarmupId}
      action={action}
    />,
  );
}

function openDialog() {
  fireEvent.click(screen.getByRole("button", { name: "Iniciar treino" }));
  return screen.getByRole("dialog", { name: "Iniciar Push Workout" });
}

describe("resolveTrainingWorkoutWarmups", () => {
  it("suggests the first compatible warm-up and lists it before the other warm-ups", () => {
    expect(resolveTrainingWorkoutWarmups(plan, push)).toEqual({
      suggestedWarmupId: "pre_t1",
      warmups: [
        { sessionId: "pre_t1", name: "Push Warmup" },
        { sessionId: "pre_fv", name: "Footvolley Warmup" },
      ],
    });
    expect(resolveTrainingWorkoutWarmups(plan, plan.sessions[1]!).suggestedWarmupId).toBeNull();
  });
});

describe("TrainingWorkoutStart", () => {
  it("offers the suggested warm-up, the other warm-ups, and no warm-up", () => {
    renderStart(vi.fn());

    const dialog = openDialog();
    const select = within(dialog).getByRole("combobox", { name: "Aquecimento" });
    expect(select).toHaveValue("pre_t1");
    expect(
      within(select)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Push Warmup (sugerido)", "Footvolley Warmup", "Sem aquecimento"]);
  });

  it("starts with the chosen warm-up and opens the executor already started", async () => {
    const action = vi.fn<TrainingWorkoutStartAction>(async () => ({
      status: "started",
      activityId: "activity-1",
      civilDate: "2026-12-04" as never,
      created: true,
    }));
    renderStart(action);

    const dialog = openDialog();
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Aquecimento" }), {
      target: { value: "none" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Iniciar" }));

    await waitFor(() =>
      expect(navigation.push).toHaveBeenCalledWith(
        "/workout/activity/activity-1?date=2026-12-04&start=1",
      ),
    );
    // The plan page stays mounted under the workout, so going back must not show this dialog.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "Iniciar treino" })).toBeEnabled();
    const formData = action.mock.calls[0]![1];
    expect(formData.get("sessionId")).toBe("t1");
    expect(formData.get("preparationSessionId")).toBe("none");
    expect(formData.get("requestId")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("repeats the same request after a lost response and shows the save error", async () => {
    const action = vi
      .fn<TrainingWorkoutStartAction>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ status: "conflict", message: "Tente novamente." });
    renderStart(action);

    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Iniciar" }));
    expect(
      await within(dialog).findByText(
        "Não foi possível confirmar o salvamento. Confira a agenda antes de tentar novamente.",
      ),
    ).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Iniciar" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));

    expect(action.mock.calls[1]![1].get("requestId")).toBe(
      action.mock.calls[0]![1].get("requestId"),
    );
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("closes without starting anything", () => {
    const action = vi.fn<TrainingWorkoutStartAction>();
    renderStart(action);

    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });
});
