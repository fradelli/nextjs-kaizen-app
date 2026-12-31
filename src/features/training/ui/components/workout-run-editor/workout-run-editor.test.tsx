import { afterEach, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { RunResult } from "@/features/training/application/workout-run.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import { toWorkoutSession } from "@/features/training/ui/lib/workout-session/workout-session";
import { useWorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit";
import { UnsavedChangesDialog } from "../unsaved-changes-dialog/unsaved-changes-dialog";
import { WorkoutEditActions } from "./components/workout-edit-actions/workout-edit-actions";
import { WorkoutRunEditor } from "./workout-run-editor";
import type { WorkoutRunEditorProps } from "./workout-run-editor.types";
import { runSetKey } from "./workout-run-editor.utils";

vi.mock("@/features/training/ui/components/exercise-picker/exercise-picker", () => ({
  ExercisePicker: () => null,
}));
const leave = vi.fn();
afterEach(() => {
  cleanup();
  leave.mockClear();
});

const squat: CatalogOption = {
  exerciseId: "squat",
  namePt: "Agachamento",
  nameEn: "Squat",
  synonyms: [],
  primaryGroups: [],
  muscles: [],
  configurations: [],
  mapped: true,
  measure: "reps",
  loadApplicable: true,
  assistance: false,
  instructions: [],
};
const item: TrainingPlanExercise = {
  id: "i1",
  exerciseId: "squat",
  priority: null,
  notes: null,
  block: null,
  sets: [
    { id: "s1", kind: "work", targetMinimum: 8, targetMaximum: 12, loadKg: "40", restSeconds: 90 },
  ],
};
const key = runSetKey("i1", "s1");
const done = {
  setNumber: 1,
  kind: "work" as const,
  value: 10,
  leftValue: null,
  rightValue: null,
  loadKg: "40",
};

const run = (completed: boolean, confirmed: boolean) =>
  ({
    revision: 0,
    exercises: [item],
    sets: { [key]: { ...done, confirmed } },
    completed: { i1: completed },
  }) as never;

function Workout({
  completed,
  confirmed,
  ...calls
}: Pick<WorkoutRunEditorProps, "onEdit" | "onSetChange" | "onComment" | "onComplete" | "onRest"> & {
  completed: boolean;
  confirmed: boolean;
}) {
  const edit = useWorkoutRunEdit(run(completed, confirmed), leave);
  const base = { sessionId: "w", role: "main" as const, name: "A" };
  return (
    <>
      <button type="button" onClick={() => edit.askToLeave() || leave()}>
        Voltar
      </button>
      {edit.leaving ? (
        <UnsavedChangesDialog
          description=""
          onSave={edit.saveAndLeave}
          onDiscard={edit.discardAndLeave}
          onKeepEditing={edit.keepEditing}
        />
      ) : null}
      <WorkoutEditActions
        edit={edit}
        finish={<button type="button">Finalizar</button>}
        discard={null}
      />
      <WorkoutRunEditor
        run={run(completed, confirmed)}
        edit={edit}
        session={toWorkoutSession(base as never, edit.exercises!, [squat])}
        catalog={{ items: [squat], failed: false, add: vi.fn() }}
        comments={{ squat: "Joelho ok" }}
        {...calls}
      />
    </>
  );
}

function setup(completed = false, confirmed = false, status: RunResult["status"] = "ok") {
  const calls = {
    onEdit: vi.fn<WorkoutRunEditorProps["onEdit"]>(async () => ({ status })),
    onSetChange: vi.fn(),
    onComment: vi.fn(),
    onComplete: vi.fn(),
    onRest: vi.fn(),
  };
  render(<Workout completed={completed} confirmed={confirmed} {...calls} />);
  return calls;
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const restField = "Descanso entre séries, em segundos";

it("keeps the previous set, the prescription, the switch, and the note of the workout", () => {
  const calls = setup();
  expect(screen.getByText("Anterior")).toBeTruthy();
  expect(screen.queryByText(/Previsto/)).toBeNull();
  // What is planned shows inside the empty field.
  expect(screen.getByLabelText(/^Série 1 Repet/).getAttribute("placeholder")).toBe("8–12");
  fireEvent.click(screen.getByRole("switch"));
  expect(calls.onComplete).toHaveBeenCalledWith("i1", true);
  fireEvent.click(screen.getByRole("button", { name: "Nota" }));
  const note = screen.getByRole("textbox", { name: "Nota" });
  expect(note).toHaveProperty("value", "Joelho ok");
  fireEvent.change(note, { target: { value: "Subir carga" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(calls.onComment).toHaveBeenCalledWith("squat", "Subir carga");
  expect(calls.onEdit).not.toHaveBeenCalled();
});

it("starts the rest of the set on the check, without asking for a scope", () => {
  const calls = setup();
  fireEvent.click(screen.getAllByRole("checkbox")[0]!);
  expect(calls.onSetChange).toHaveBeenCalledWith(key, expect.objectContaining({ confirmed: true }));
  expect(calls.onRest).toHaveBeenCalledWith(expect.objectContaining({ key }));
  expect(calls.onEdit).not.toHaveBeenCalled();
});

it("shows only the header of a finished exercise", () => {
  setup(true);
  expect(screen.queryByText("Anterior")).toBeNull();
  expect(screen.queryByRole("button", { name: "Adicionar série" })).toBeNull();
  expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
});

it("adds a set to this workout only, without an edit or a question", async () => {
  const calls = setup();
  click("Adicionar série");
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Adicionar série" }),
  );
  const [steps, scope] = calls.onEdit.mock.calls[0]!;
  expect(steps).toHaveLength(1);
  expect(steps[0]!.change.kind).toBe("addSet");
  expect(scope).toBe("today");
  expect(screen.queryByText("Somente neste treino")).toBeNull();
});

it("shows what changes the workout only while it is edited, and locks the records", () => {
  setup();
  const load = () => screen.getByLabelText(/^Série 1 Carga/);
  expect(screen.queryByRole("button", { name: "Remover Série 1" })).toBeNull();
  expect(screen.queryByLabelText(restField)).toBeNull();
  expect(screen.queryByRole("button", { name: "Adicionar exercício" })).toBeNull();
  expect(load()).toHaveProperty("disabled", false);
  // A row that cannot move must not read as a disabled control.
  expect(load().closest("[aria-disabled=true], [role=button]")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Mover/ })).toBeNull();
  click("Editar");
  expect(screen.queryByRole("button", { name: "Finalizar" })).toBeNull();
  expect(screen.getByRole("button", { name: "Remover Série 1" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Adicionar exercício" })).toBeTruthy();
  expect(screen.getByLabelText(restField)).toHaveProperty("value", "90");
  expect(load()).toHaveProperty("disabled", true);
  expect(load()).toHaveProperty("value", "40");
  expect(screen.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true");
  click("Cancelar");
  expect(screen.queryByRole("button", { name: "Remover Série 1" })).toBeNull();
  expect(screen.getByRole("button", { name: "Finalizar" })).toBeTruthy();
});

it("asks once, on save, where all the changes apply", async () => {
  const calls = setup();
  click("Editar");
  for (const value of ["60", "75"]) {
    fireEvent.change(screen.getByLabelText(restField), { target: { value } });
    fireEvent.blur(screen.getByLabelText(restField));
  }
  click("Remover Série 1");
  expect(calls.onEdit).not.toHaveBeenCalled();
  click("Salvar");
  fireEvent.click(await screen.findByRole("button", { name: "Neste e nos próximos" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull());
  expect(calls.onEdit).toHaveBeenCalledTimes(1);
  const [steps, scope] = calls.onEdit.mock.calls[0]!;
  expect(steps.map((step) => step.change.kind)).toEqual(["editRest", "removeSet"]);
  expect(steps[0]!.next[0]!.sets[0]!.restSeconds).toBe(75);
  expect(scope).toBe("future");
});

it("keeps the changes on the screen when saving fails", async () => {
  setup(false, false, "invalid");
  click("Editar");
  click("Remover Série 1");
  click("Salvar");
  fireEvent.click(await screen.findByRole("button", { name: "Somente neste treino" }));
  expect(await screen.findByText(/Não foi possível salvar a mudança/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Salvar" })).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
});

it("closes an edit without changes, without a question", () => {
  const calls = setup();
  click("Editar");
  click("Salvar");
  expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
  expect(calls.onEdit).not.toHaveBeenCalled();
});

it("warns before removing a checked set", () => {
  setup(false, true);
  click("Editar");
  click("Remover Série 1");
  const dialog = screen.getByRole("dialog");
  expect(screen.getByLabelText(/^Série 1 Carga/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Remover" }));
  expect(screen.queryByLabelText(/^Série 1 Carga/)).toBeNull();
});

it("opens a finished exercise while the workout is edited", () => {
  setup(true);
  expect(screen.queryByText("Anterior")).toBeNull();
  click("Editar");
  expect(screen.getByText("Anterior")).toBeTruthy();
});

function changeRestAndGoBack() {
  click("Editar");
  const rest = screen.getByLabelText("Descanso entre séries, em segundos");
  fireEvent.change(rest, { target: { value: "30" } });
  fireEvent.blur(rest);
  click("Voltar");
}

it("goes back at once when the edit has no change", () => {
  setup();
  click("Editar");
  click("Voltar");
  expect(leave).toHaveBeenCalledOnce();
});

it("goes back after the changes of the edit are saved", async () => {
  const { onEdit } = setup();
  changeRestAndGoBack();
  expect(leave).not.toHaveBeenCalled();
  click("Salvar alterações");
  fireEvent.click(await screen.findByRole("button", { name: "Somente neste treino" }));
  await waitFor(() => expect(leave).toHaveBeenCalledOnce());
  expect(onEdit).toHaveBeenCalled();
});

it("goes back without saving when the changes of the edit are discarded", () => {
  const { onEdit } = setup();
  changeRestAndGoBack();
  click("Descartar alterações");
  expect(leave).toHaveBeenCalledOnce();
  expect(onEdit).not.toHaveBeenCalled();
});

it("stays in the edit when its save fails on the way back", async () => {
  setup(false, false, "conflict");
  changeRestAndGoBack();
  click("Salvar alterações");
  fireEvent.click(await screen.findByRole("button", { name: "Somente neste treino" }));
  await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
  expect(leave).not.toHaveBeenCalled();
});
