import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it, vi } from "vitest";

import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingFormAction } from "@/features/training/ui/training-action.types";
import messages from "../../../../../../../../../../../../messages/en.json";
import { TrainingCompletedExerciseCorrection } from "./training-completed-exercise-correction";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

const set = {
  kind: "work",
  confirmed: true,
  status: "completed",
  value: 400,
  leftValue: null,
  rightValue: null,
  directionValues: null,
  loadKg: null,
  revision: 0,
} as const;
const run = {
  prescriptionId: "run",
  exerciseId: "run",
  name: "Run",
  loadApplicable: false,
  loadUnit: null,
  restSeconds: null,
  dose: {
    sourceText: "400 m",
    minimum: 400,
    maximum: 400,
    unit: "distance_time",
    scope: "total",
    qualifier: null,
  },
  history: [],
  status: "completed",
  comment: null,
  revision: 3,
  sets: [
    { ...set, setNumber: 1, durationSeconds: 90 },
    { ...set, setNumber: 2, durationSeconds: 95 },
  ],
} as unknown as TrainingDayExerciseDto;

it("shows the recorded time of each set and sends the corrected one", async () => {
  const action = vi.fn<TrainingFormAction>(async () => ({ status: "idle" }));
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="America/Sao_Paulo">
      <TrainingCompletedExerciseCorrection
        civilDate="2026-09-13"
        activityId="activity"
        sessionId="main"
        exercise={run}
        action={action}
      />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: messages.training.correctExercise }));
  const times = screen
    .getAllByRole("spinbutton")
    .filter((field) => field.id.endsWith("-durationSeconds"));
  expect(times.map((field) => (field as HTMLInputElement).value)).toEqual(["90", "95"]);

  fireEvent.change(times[0]!, { target: { value: "120" } });
  fireEvent.click(screen.getByRole("button", { name: messages.training.saveCorrection }));

  await waitFor(() => expect(action).toHaveBeenCalled());
  expect(JSON.parse(String(action.mock.calls[0]![1].get("sets")))).toMatchObject([
    { setNumber: 1, value: 400, durationSeconds: 120, confirmed: true },
    { setNumber: 2, value: 400, durationSeconds: 95, confirmed: true },
  ]);
});
