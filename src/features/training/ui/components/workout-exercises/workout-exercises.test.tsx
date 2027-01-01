import { afterEach, describe, expect, it, vi } from "vitest";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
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
import { toWorkoutSession } from "@/features/training/ui/lib/workout-session/workout-session";
import { WorkoutExercises } from "./workout-exercises";

const squat: CatalogOption = {
  exerciseId: "squat",
  namePt: "Agachamento",
  nameEn: "Squat",
  synonyms: [],
  primaryGroups: ["Quadríceps", "Glúteos"],
  muscles: [],
  configurations: [],
  mapped: true,
  measure: "reps",
  loadApplicable: true,
  assistance: false,
  instructions: [],
};
const plank: CatalogOption = {
  ...squat,
  exerciseId: "plank",
  namePt: "Prancha",
  measure: "seconds",
  loadApplicable: false,
};

vi.mock("@/features/training/ui/components/exercise-picker/exercise-picker", () => ({
  ExercisePicker: ({
    initialGroup,
    onConfirm,
  }: {
    initialGroup?: string;
    onConfirm: (items: readonly CatalogOption[]) => void;
  }) => (
    <button type="button" data-group={initialGroup} onClick={() => onConfirm([plank])}>
      confirm-picker
    </button>
  ),
}));
afterEach(cleanup);

const item: TrainingPlanExercise = {
  id: "i1",
  exerciseId: "squat",
  priority: null,
  notes: null,
  block: null,
  sets: [
    {
      id: "s1",
      kind: "warmup",
      targetMinimum: 10,
      targetMaximum: 10,
      loadKg: "20",
      restSeconds: 45,
    },
    { id: "s2", kind: "work", targetMinimum: 12, targetMaximum: 12, loadKg: "40", restSeconds: 90 },
  ],
};

function setup(exercises = [item]) {
  const onChange = vi.fn();
  const workout = { sessionId: "w", role: "main" as const, name: "A" };
  render(
    <WorkoutExercises
      exercises={exercises}
      session={toWorkoutSession(workout as never, exercises, [squat, plank])}
      catalog={[squat, plank]}
      onChange={onChange}
    />,
  );
  return onChange;
}

async function openMenu(action: string) {
  fireEvent.click(screen.getAllByRole("button", { name: /Agachamento/, expanded: false })[0]!);
  fireEvent.click(await screen.findByRole("menuitem", { name: action }));
}

describe("WorkoutExercises", () => {
  it("applies a set field on blur, not per keystroke", () => {
    const onChange = setup();
    const load = screen.getByLabelText("Set 1 Load (kg)");
    fireEvent.change(load, { target: { value: "42.5" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(load);
    const [next, , change] = onChange.mock.calls[0]!;
    expect(next[0].sets[1].loadKg).toBe("42.5");
    expect(change).toEqual({ kind: "editSet", exerciseId: "i1", setId: "s2" });
  });

  it("has one repetitions field, which takes a value or a range", () => {
    const onChange = setup([
      { ...item, sets: [{ ...item.sets[1]!, targetMinimum: 8, targetMaximum: 12 }] },
    ]);
    const target = screen.getByLabelText("Set 1 Repetitions");
    expect(target).toHaveProperty("value", "8–12");
    fireEvent.change(target, { target: { value: "6-10" } });
    fireEvent.blur(target);
    expect(onChange.mock.calls[0]![0][0].sets[0]).toMatchObject({
      targetMinimum: 6,
      targetMaximum: 10,
    });
  });

  it("keeps the check of a set disabled until the workout runs", () => {
    setup();
    for (const check of screen.getAllByRole("checkbox"))
      expect(check).toHaveAttribute("aria-disabled", "true");
  });

  it("changes the rest of the work sets from the header", () => {
    const onChange = setup();
    const rest = screen.getByLabelText("Rest between sets, in seconds");
    fireEvent.change(rest, { target: { value: "75" } });
    fireEvent.blur(rest);
    const [next, , change] = onChange.mock.calls[0]!;
    expect(next[0].sets.map((s: { restSeconds: number }) => s.restSeconds)).toEqual([45, 75]);
    expect(change).toEqual({ kind: "editRest", exerciseId: "i1" });
    fireEvent.change(rest, { target: { value: "" } });
    fireEvent.blur(rest);
    expect(onChange.mock.calls[1]![0][0].sets[1].restSeconds).toBeNull();
    fireEvent.change(rest, { target: { value: "4000" } });
    fireEvent.blur(rest);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("changes the type of a set from its number, and removes it at the end of the row", async () => {
    const onChange = setup();
    const number = screen.getByRole("button", { name: "Type or position of Set 1" });
    fireEvent.click(number);
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Warm-up" }));
    expect(onChange.mock.calls[0]![0][0].sets[1]).toMatchObject({ id: "s2", kind: "warmup" });
    fireEvent.click(screen.getByRole("button", { name: "Remove Set 1" }));
    expect(onChange.mock.calls[1]![0][0].sets.map((s: { id: string }) => s.id)).toEqual(["s1"]);
    expect(onChange.mock.calls[1]![2]).toEqual({
      kind: "removeSet",
      exerciseId: "i1",
      setId: "s2",
    });
  });

  it("moves a set with Alt+ArrowUp and keeps its identity", () => {
    const onChange = setup();
    fireEvent.keyDown(screen.getByRole("button", { name: "Type or position of Set 1" }), {
      key: "ArrowUp",
      altKey: true,
    });
    const [next, , change] = onChange.mock.calls[0]!;
    expect(next[0].sets.map((s: { id: string }) => s.id)).toEqual(["s2", "s1"]);
    expect(change.kind).toBe("moveSet");
  });

  it("offers the moves in the menus of an exercise and of a set", async () => {
    const onChange = setup([item, { ...item, id: "i2", sets: [] }]);
    const labels = async () =>
      (await screen.findAllByRole("menuitem")).map((action) => action.textContent);
    fireEvent.click(screen.getAllByRole("button", { name: /^More actions/ })[0]!);
    expect(await labels()).toEqual([
      "Replace",
      "Duplicate with another exercise",
      "Move up",
      "Move down",
      "Remove",
    ]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Move down" }));
    const [next, , change] = onChange.mock.calls[0]!;
    expect(next.map((other: { id: string }) => other.id)).toEqual(["i2", "i1"]);
    expect(change).toEqual({ kind: "moveExercise", exerciseId: "i1" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Type or position of Set 1" }));
    expect(await labels()).toEqual(["Move up", "Move down"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Move up" }));
    expect(onChange.mock.calls[1]![2].kind).toBe("moveSet");
  });

  it("keeps the press of every control of a card, so only the card and the numbers move", () => {
    setup();
    const card = screen.getByRole("article");
    const movers = within(card)
      .getAllByRole("button")
      .filter((control) => !control.closest("[data-no-drag]"));
    expect(movers.map((control) => control.ariaLabel)).toEqual(["Move Agachamento"]);
    // The list inside the card has its own drag, which starts only at the numbers.
    expect(within(card).getByRole("list", { name: /^Sets of/ })).toHaveAttribute("data-no-drag");
  });

  it("adds a set from the previous one with a new identity", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("button", { name: "Add set" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add set" }));
    const [next] = onChange.mock.calls[0]!;
    expect(next[0].sets).toHaveLength(3);
    expect(next[0].sets[2]).toMatchObject({ loadKg: "40", restSeconds: 90 });
    expect(next[0].sets[2].id).not.toBe("s2");
  });

  it("adds the picked exercises and reports them", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("button", { name: "Add exercise" }));
    fireEvent.click(screen.getByRole("button", { name: "confirm-picker" }));
    const [next, added, change] = onChange.mock.calls[0]!;
    expect(next[1].exerciseId).toBe("plank");
    expect(added).toEqual([plank]);
    expect(change.kind).toBe("addExercise");
  });

  it("copies the sets to another exercise, right after the original", async () => {
    const onChange = setup([item, { ...item, id: "i2", exerciseId: "row", sets: [] }]);
    await openMenu("Duplicate with another exercise");
    fireEvent.click(screen.getByRole("button", { name: "confirm-picker" }));
    const [next, , change] = onChange.mock.calls[0]!;
    expect(next.map((e: TrainingPlanExercise) => e.exerciseId)).toEqual(["squat", "plank", "row"]);
    expect(next[0]).toEqual(item);
    expect(next[1].sets).toHaveLength(2);
    expect(next[1].sets.map((s: { id: string }) => s.id)).not.toContain("s1");
    expect(change).toEqual({
      kind: "addExercise",
      exerciseId: next[1].id,
    });
  });

  it("opens the catalog on the main muscle group only to replace an exercise", async () => {
    setup();
    await openMenu("Replace");
    const picker = screen.getByRole("button", { name: "confirm-picker" });
    expect(picker.dataset.group).toBe("Quadríceps");
    fireEvent.click(picker);
    fireEvent.click(screen.getByRole("button", { name: "Add exercise" }));
    expect(screen.getByRole("button", { name: "confirm-picker" }).dataset.group).toBeUndefined();
  });

  it("asks before removing an exercise with sets", async () => {
    const onChange = setup();
    await openMenu("Remove");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove" }));
    expect(onChange.mock.calls[0]![0]).toEqual([]);
  });

  it("keeps the load column, disabled, for an exercise without load", () => {
    setup([{ ...item, exerciseId: "plank" }]);
    expect(screen.getByLabelText(/^Set 1 Load/)).toHaveProperty("disabled", true);
  });
});
