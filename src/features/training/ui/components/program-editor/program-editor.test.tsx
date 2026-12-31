import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import {
  cleanup,
  fireEvent,
  render as renderUI,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../../../messages/en.json";
import type { ReactElement } from "react";
function render(ui: ReactElement) {
  return renderUI(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );
}
import type { WorkoutActions } from "@/features/training/ui/training-action.types";
import { ProgramEditor } from "./program-editor";
import type { ProgramEditorSave, ProgramEditorSnapshot } from "./program-editor.types";
import { canStart } from "./program-editor.utils";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@/features/training/ui/components/exercise-picker/exercise-picker", () => ({
  ExercisePicker: () => null,
}));
const workoutActions = {
  start: vi.fn<WorkoutActions["start"]>(),
  run: vi.fn<WorkoutActions["run"]>(async () => ({ status: "ok" })),
  control: vi.fn<WorkoutActions["control"]>(),
  saveExercise: vi.fn<WorkoutActions["saveExercise"]>(),
  rename: vi.fn<WorkoutActions["rename"]>(),
};
const readWorkout = vi.fn(async () => null);
const workoutProps = { workoutActions, readWorkout };
beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/programs/v1");
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const workout = (id: string, name: string, exercises = 0): TrainingPlanWorkout => ({
  id,
  role: "main",
  name,
  targetDurationMinutes: 60,
  shortDurationMinutes: null,
  intensity: null,
  notes: null,
  preparationIds: [],
  exercises: Array.from({ length: exercises }, (_, i) => ({
    id: `${id}-${i}`,
    exerciseId: "squat",
    priority: null,
    notes: null,
    block: null,
    sets: [],
  })),
});

const snapshot: ProgramEditorSnapshot = {
  planId: "p1",
  planVersionId: "v1",
  revision: 3,
  active: true,
  composition: { name: "Força", workouts: [workout("a", "A", 1), workout("b", "B")] },
};

describe("ProgramEditor", () => {
  it("creates a program and moves to its address", async () => {
    const save = vi.fn<ProgramEditorSave>(async () => ({
      status: "saved",
      planId: "x",
      revision: 1,
      planVersionId: "v9",
    }));
    render(<ProgramEditor snapshot={null} catalog={[]} {...workoutProps} save={save} />);
    expect(document.activeElement).toBe(screen.getByLabelText("Program name"));
    fireEvent.change(screen.getByLabelText("Program name"), {
      target: { value: "Força na areia" },
    });
    fireEvent.blur(screen.getByLabelText("Program name"));
    fireEvent.click(await screen.findByRole("button", { name: "Add workout" }));
    expect(screen.getByLabelText("Workout name")).toHaveProperty("value", "Workout 1");
    expect(screen.queryByRole("button", { name: "Start workout" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/programs/v9"));
    expect(save.mock.calls[0]![0]).toMatchObject({
      expectedRevision: null,
      composition: { name: "Força na areia" },
    });
  });

  it("opens a workout by clicking anywhere on its card", () => {
    render(<ProgramEditor snapshot={snapshot} catalog={[]} {...workoutProps} save={vi.fn()} />);
    fireEvent.click(screen.getByRole("link", { name: "B" }));
    expect(screen.getByRole("heading", { name: "B", level: 1 })).toBeTruthy();
  });

  it("reorders workouts with the keyboard and offers no arrow buttons", async () => {
    const save = vi.fn<ProgramEditorSave>(async () => ({ status: "conflict", currentRevision: 4 }));
    render(<ProgramEditor snapshot={snapshot} catalog={[]} {...workoutProps} save={save} />);
    expect(screen.queryByRole("button", { name: /move (up|down)/i })).toBeNull();
    fireEvent.keyDown(screen.getByRole("button", { name: /^(Move|Reorder|Drag).*B/i }), {
      key: "ArrowUp",
      altKey: true,
    });
    fireEvent.click(screen.getByRole("button", { name: "Save program" }));
    await screen.findByText(/Another edit changed this program/);
    expect(save.mock.calls[0]![0].composition.workouts.map((w) => w.id)).toEqual(["b", "a"]);
    // The conflict keeps the working copy.
    const list = screen.getByRole("list", { name: "Workouts" });
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["B", "A"]);
  });

  function openWorkoutA(save: ProgramEditorSave = vi.fn()) {
    render(<ProgramEditor snapshot={snapshot} catalog={[]} {...workoutProps} save={save} />);
    fireEvent.click(screen.getByRole("link", { name: "A" }));
  }

  async function editAndRename(name: string) {
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: /Rename|Edit/ }));
    fireEvent.change(screen.getByLabelText("Workout name"), { target: { value: name } });
    fireEvent.keyDown(screen.getByLabelText("Workout name"), { key: "Enter" });
    await screen.findByRole("heading", { name, level: 1 });
  }

  it("opens a saved workout to read, with start and edit", async () => {
    openWorkoutA();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Start workout" })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add exercise" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Rename/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.queryByRole("button", { name: "Start workout" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Add exercise" }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Start workout" })).toBeTruthy();
  });

  it("drops the changes of the workout when the edit is canceled", async () => {
    openWorkoutA();
    await editAndRename("A2");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "A", level: 1 })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(window.localStorage.getItem("kaizen:program-draft:p1")).toBeNull();
  });

  it("asks to save or discard before going back with changes", async () => {
    const save = vi.fn<ProgramEditorSave>(async () => ({
      status: "saved",
      planId: "p1",
      revision: 4,
      planVersionId: "v1",
    }));
    openWorkoutA(save);
    await editAndRename("A2");
    const goBack = () => fireEvent.click(screen.getByRole("link", { name: "Back to program" }));

    goBack();
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("heading", { name: "A2", level: 1 })).toBeTruthy();

    goBack();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("list", { name: "Workouts" })).toBeTruthy();
    expect(save.mock.calls[0]![0].composition.workouts[0]!.name).toBe("A2");
  });

  it("goes back without the changes when they are discarded", async () => {
    const save = vi.fn<ProgramEditorSave>();
    openWorkoutA(save);
    await editAndRename("A2");
    fireEvent.click(screen.getByRole("link", { name: "Back to program" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    const list = await screen.findByRole("list", { name: "Workouts" });
    expect(within(list).getByRole("link", { name: "A" })).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it("stays in the edit when the save fails", async () => {
    openWorkoutA(vi.fn(async () => ({ status: "conflict" as const, currentRevision: 4 })));
    await editAndRename("A2");
    fireEvent.click(screen.getByRole("link", { name: "Back to program" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/Another edit changed this program/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "A2", level: 1 })).toBeTruthy();
  });

  it("does not start a workout of a program that is not the main one", () => {
    render(
      <ProgramEditor
        snapshot={{ ...snapshot, active: false }}
        catalog={[]}
        {...workoutProps}
        save={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("link", { name: "A" }));
    expect(screen.getByRole("button", { name: "Start workout" })).toHaveProperty("disabled", true);
  });

  it("runs a workout in its place, at its address, and finds it again", async () => {
    // The server does not answer; the workout starts all the same.
    workoutActions.start.mockRejectedValue(new Error("offline"));
    openWorkoutA();
    const address = window.location.href;
    const start = screen.getByRole("button", { name: "Start workout" });
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
    const card = screen.getByRole("list", { name: "Exercises" }).firstElementChild;
    fireEvent.click(start);
    expect(screen.queryByRole("button", { name: "Start workout" })).toBeNull();
    expect(screen.getByRole("list", { name: "Exercises" }).firstElementChild).toBe(card);
    expect(window.location.href).toBe(address);
    expect(navigation.push).not.toHaveBeenCalled();
    expect(await screen.findAllByText(/Saved on this device only/)).not.toHaveLength(0);
    expect(workoutActions.start).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: "a", planRevision: 3 }),
    );

    cleanup();
    openWorkoutA();
    expect(await screen.findByRole("button", { name: /Finish/ })).toBeTruthy();
    // Another workout of the program is not the running one.
    fireEvent.click(screen.getByRole("link", { name: "Back to program" }));
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  it("goes back to the training page that opened the workout", () => {
    render(
      <ProgramEditor
        snapshot={snapshot}
        catalog={[]}
        {...workoutProps}
        save={vi.fn()}
        initialWorkoutId="a"
        origin="training"
      />,
    );
    expect(document.querySelector('a[href="/training"]')).toBeTruthy();
  });

  it("is read-only while a workout runs", () => {
    render(
      <ProgramEditor
        snapshot={{ ...snapshot, runLocked: true, resumeHref: "/workout/run" }}
        catalog={[]}
        {...workoutProps}
        save={vi.fn()}
      />,
    );
    expect(screen.getByRole("link", { name: "Resume" }).getAttribute("href")).toBe("/workout/run");
    expect(screen.getByRole("button", { name: "Save program" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Add workout" })).toHaveProperty("disabled", true);
  });

  it("offers to restore a draft kept in the browser", async () => {
    window.localStorage.setItem(
      "kaizen:program-draft:p1",
      JSON.stringify({ baseRevision: 2, composition: { name: "Rascunho", workouts: [] } }),
    );
    render(<ProgramEditor snapshot={snapshot} catalog={[]} {...workoutProps} save={vi.fn()} />);
    expect(await screen.findByText(/earlier version/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Restore changes" }));
    expect(screen.getByRole("heading", { name: "Rascunho", level: 1 })).toBeTruthy();
  });
});

describe("canStart", () => {
  it("needs a saved, clean, unlocked main workout with exercises", () => {
    const ok = { saved: true, dirty: false, locked: false };
    expect(canStart(workout("a", "A", 1), ok)).toBe(true);
    expect(canStart(workout("a", "A"), ok)).toBe(false);
    expect(canStart(workout("a", "A", 1), { ...ok, dirty: true })).toBe(false);
    expect(canStart({ ...workout("a", "A", 1), role: "preparation" }, ok)).toBe(false);
  });
});
