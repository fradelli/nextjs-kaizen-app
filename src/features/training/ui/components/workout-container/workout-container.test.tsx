import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type {
  WorkoutStartResult,
  WorkoutStarted,
} from "@/features/training/application/workout-activity.types";
import type { RecordedRun } from "@/features/training/application/workout-run.types";
import type {
  TrainingPlanExercise,
  TrainingPlanWorkout,
} from "@/features/training/domain/training-plan-composition.types";
import type { TrainingActivityExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import { trainingActivityDraftKey } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { runSetKey } from "@/features/training/ui/lib/workout-run-sets/workout-run-sets";
import { toWorkoutSession } from "@/features/training/ui/lib/workout-session/workout-session";
import type { WorkoutActions } from "@/features/training/ui/training-action.types";
import { WorkoutContainer } from "./workout-container";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/training/ui/components/exercise-picker/exercise-picker", () => ({
  ExercisePicker: () => null,
}));

const date = "2026-09-17";
const activityId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";
const startedAt = "2026-09-17T14:30:00.000Z";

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
const workout: TrainingPlanWorkout = {
  id: "w",
  role: "main",
  name: "Treino A",
  targetDurationMinutes: 45,
  shortDurationMinutes: null,
  intensity: null,
  notes: null,
  preparationIds: [],
  exercises: [item],
};
const main = toWorkoutSession({ ...workout, sessionId: "w" }, workout.exercises, [squat]);
const activity: TrainingActivityDto = {
  id: activityId,
  type: "structured_training",
  source: "plan",
  role: "primary",
  name: "Treino A",
  sport: null,
  status: "scheduled",
  plannedStartTime: null,
  plannedEndTime: null,
  plannedDurationMinutes: 45,
  actualStartTime: null,
  actualEndTime: null,
  actualDurationMinutes: null,
  startedAt: null,
  completedAt: null,
  accumulatedActiveSeconds: 0,
  currentIntervalStartedAt: null,
  intervals: [],
  intensity: null,
  energy: null,
  comment: null,
  revision: 0,
  structured: { main, preparation: null },
  preparations: [],
};
const started: WorkoutStarted = {
  status: "started",
  activityId,
  civilDate: date as never,
  activityRevision: 0,
  run: { revision: 0, exercises: [item] },
  preparation: null,
};
const actions = {
  start: vi.fn<WorkoutActions["start"]>(),
  run: vi.fn<WorkoutActions["run"]>(),
  control: vi.fn<WorkoutActions["control"]>(),
  saveExercise: vi.fn<WorkoutActions["saveExercise"]>(),
  rename: vi.fn<WorkoutActions["rename"]>(),
};

beforeEach(() => {
  vi.setSystemTime(new Date("2026-09-17T15:00:00Z"));
  window.localStorage.clear();
  vi.clearAllMocks();
  actions.start.mockResolvedValue(started);
  actions.run.mockResolvedValue({ status: "ok" });
  actions.control.mockResolvedValue({ status: "saved", revision: 1 });
  actions.saveExercise.mockResolvedValue({ status: "saved", revision: 2 });
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const container = (props: Partial<Parameters<typeof WorkoutContainer>[0]> = {}) => (
  <WorkoutContainer
    activity={activity}
    civilDate={date}
    workout={workout}
    program={null}
    catalog={[squat]}
    back={{ href: "/workout", label: "Voltar", leavesProgram: true }}
    actions={actions}
    canStart
    run={null}
    {...props}
  />
);

const key = runSetKey("i1", "s1");
const stored = (id = activityId): TrainingActivityExecutionDraft | null =>
  JSON.parse(window.localStorage.getItem(trainingActivityDraftKey(date, id)) ?? "null");
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
/** Editing a running workout is in its menu. */
const editItem = () => {
  click(/^Mais ações/);
  return screen.getByRole("menuitem", { name: "Editar" });
};
const openEdit = () => fireEvent.click(editItem());
const startButton = () => screen.getByRole("button", { name: "Iniciar treino" });
const WAITING = "Salvo só neste aparelho.";
const restField = "Descanso entre séries, em segundos";

/** Opens the screen on a workout this device already runs. */
async function openRunning({ completed = false, confirmed = false, pending = false } = {}) {
  const draft: TrainingActivityExecutionDraft = {
    version: 1,
    activityName: "Treino A",
    activityId,
    civilDate: date,
    expectedRevision: 0,
    status: "in_progress",
    startedAt,
    intervals: [{ startedAt, endedAt: null }],
    exercises: {
      "main:squat": {
        sessionId: "w",
        exerciseId: "squat",
        role: "main",
        completed,
        comment: "Joelho ok",
        sets: [],
      },
    },
    workout: { planId: null, planVersionId: null, workoutId: "w" },
    ...(pending ? { start: { planRevision: null } } : {}),
    run: {
      revision: 0,
      exercises: [item],
      completed: { i1: completed },
      sets: {
        [key]: {
          setNumber: 1,
          kind: "work",
          confirmed,
          value: "10",
          leftValue: "",
          rightValue: "",
          directionValues: {},
          loadKg: "40",
        },
      },
    },
  };
  window.localStorage.setItem(trainingActivityDraftKey(date, activityId), JSON.stringify(draft));
  render(container());
  await screen.findByRole("button", { name: /^Finalizar atividade/ });
}

async function start(props?: Parameters<typeof container>[0]) {
  const view = render(container(props));
  await waitFor(() => expect(startButton()).toBeEnabled());
  fireEvent.click(startButton());
  return view;
}

it("shows the prescription without a record before the start", async () => {
  render(container());
  expect(screen.getByText("Agachamento")).toBeVisible();
  expect(screen.queryByRole("switch")).toBeNull();
  // Until the page knows whether the workout runs, the start only keeps its place.
  expect(startButton()).toBeDisabled();
  expect(startButton()).toHaveClass("invisible");
  await waitFor(() => expect(startButton()).toBeEnabled());
  expect(startButton()).not.toHaveClass("invisible");
  expect(window.localStorage).toHaveLength(0);
});

it("starts on the same screen before the server answers", async () => {
  let answer!: (result: WorkoutStartResult) => void;
  actions.start.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  render(container());
  await waitFor(() => expect(startButton()).toBeEnabled());
  const article = document.querySelector("article");
  const card = screen.getByText("Agachamento").closest("li");
  startButton().focus();
  fireEvent.click(startButton());

  const finish = screen.getByRole("button", { name: /^Finalizar atividade/ });
  expect(finish).toHaveFocus();
  expect(screen.getByText("Treino iniciado.")).toHaveAttribute("role", "status");
  expect(document.querySelector("article")).toBe(article);
  expect(screen.getByText("Agachamento").closest("li")).toBe(card);
  // Records work at once; what the server decides waits for it.
  expect(screen.getByRole("switch")).toBeEnabled();
  const edit = editItem();
  expect(edit).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "Adicionar série" })).toBeDisabled();
  expect(stored()).toMatchObject({ start: {}, startedAt: "2026-09-17T15:00:00.000Z" });

  answer(started);
  await waitFor(() => expect(edit).not.toHaveAttribute("aria-disabled", "true"));
  expect(stored()!.start).toBeUndefined();
  expect(screen.getByText("Agachamento").closest("li")).toBe(card);
});

const recordedRun: RecordedRun = {
  startedAt,
  paused: false,
  intervals: [{ startedAt, endedAt: null }],
  revision: 3,
  exercises: [item],
};

it("resumes the workout of the server when this device has no draft of it", async () => {
  const view = render(container({ run: recordedRun }));
  expect(await screen.findByRole("button", { name: "Pausar treino" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Iniciar treino" })).toBeNull();
  // Half an hour after the start that the server recorded.
  expect(screen.getByText("00:30:00")).toBeVisible();
  expect(editItem()).not.toHaveAttribute("aria-disabled", "true");
  // Opening it records nothing on this device.
  expect(window.localStorage).toHaveLength(0);
  fireEvent.click(screen.getByRole("menuitem", { name: "Descartar treino" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Descartar treino" }),
  );
  await waitFor(() => expect(startButton()).toBeEnabled());
  expect(actions.run).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ activityId, startedAt, kind: "discard" }),
  );
  // The page still has the run until it refreshes, and the workout does not come back.
  view.rerender(container({ run: recordedRun, activity: { ...activity } }));
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(startButton()).toBeEnabled();
});

it("resumes paused a workout that another device paused", async () => {
  const endedAt = "2026-09-17T14:40:00.000Z";
  render(container({ run: { ...recordedRun, paused: true, intervals: [{ startedAt, endedAt }] } }));
  expect(await screen.findByRole("button", { name: "Continuar treino" })).toBeEnabled();
  expect(screen.getByText("00:10:00")).toBeVisible();
  expect(screen.getByLabelText("Série 1 Repetições")).toBeDisabled();
});

it("never replaces a stored draft with the run of the server", async () => {
  await openRunning({ confirmed: true });
  const before = stored();
  cleanup();
  render(container({ run: recordedRun, activity: { ...activity, revision: 5 } }));
  await waitFor(() => expect(startButton()).toBeEnabled());
  expect(stored()).toEqual(before);
});

it("keeps the records and sends the same start again when the connection returns", async () => {
  actions.start.mockRejectedValueOnce(new Error("offline"));
  await start();
  expect((await screen.findAllByText(WAITING))[0]).toBeVisible();
  // The notice takes the place of a line of the header, above nothing that would move.
  expect(screen.queryByText(/O servidor não respondeu/)).toBeNull();
  fireEvent.change(screen.getByLabelText("Série 1 Repetições"), { target: { value: "9" } });
  fireEvent(window, new Event("online"));
  await waitFor(() => expect(stored()!.start).toBeUndefined());
  expect(screen.queryByText(WAITING)).toBeNull();
  expect(screen.getByLabelText("Série 1 Repetições")).toHaveValue(9);
  expect(actions.start.mock.calls[1]).toEqual(actions.start.mock.calls[0]);
});

it("sends the start again by itself after the server failed once", async () => {
  actions.start.mockRejectedValueOnce(new Error("500"));
  const interval = vi.spyOn(window, "setInterval");
  await start();
  await screen.findAllByText(WAITING);
  const retry = interval.mock.calls.find(([, delay]) => delay === 15_000)![0] as () => void;
  act(retry);
  await waitFor(() => expect(stored()!.start).toBeUndefined());
  expect(actions.start).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(WAITING)).toBeNull();
  interval.mockRestore();
});

it("moves the records to the activity the schedule already had", async () => {
  actions.start.mockResolvedValue({ ...started, activityId: otherId, activityRevision: 2 });
  await start({ activity: { ...activity, id: "" } });
  await waitFor(() => expect(stored(otherId)).not.toBeNull());
  expect(stored(otherId)).toMatchObject({ activityId: otherId, expectedRevision: 2 });
  expect(window.localStorage).toHaveLength(1);
  expect(screen.getByRole("button", { name: /^Finalizar atividade/ })).toBeVisible();
});

it("asks before replacing another record of that activity", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const other = { version: 1, activityId: otherId, civilDate: date, status: "paused" };
  const existing = JSON.stringify({
    ...other,
    expectedRevision: 7,
    startedAt,
    intervals: [{ startedAt, endedAt: startedAt }],
    exercises: {},
  });
  window.localStorage.setItem(trainingActivityDraftKey(date, otherId), existing);
  actions.start.mockResolvedValue({ ...started, activityId: otherId });
  await start({ activity: { ...activity, id: "" } });
  expect(await screen.findByText(/já tem outro registro/)).toBeVisible();
  expect(window.localStorage.getItem(trainingActivityDraftKey(date, otherId))).toBe(existing);
  expect(window.localStorage).toHaveLength(2);

  confirm.mockReturnValue(true);
  click("Tentar de novo");
  await waitFor(() => expect(window.localStorage).toHaveLength(1));
  expect(stored(otherId)!.start).toBeUndefined();
  confirm.mockRestore();
});

it("explains a refused start and removes nothing until the choice", async () => {
  actions.start.mockResolvedValue({ status: "locked", resumeHref: "/workout/activity/other" });
  await start();
  const reason = await screen.findByRole("alert");
  expect(reason).toHaveTextContent("Há outro treino em andamento");
  expect(within(reason).getByRole("link", { name: "Retomar" })).toHaveAttribute(
    "href",
    "/workout/activity/other",
  );
  expect(stored()).not.toBeNull();
  fireEvent.click(within(reason).getByRole("button", { name: "Descartar treino" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Descartar treino" }),
  );
  await waitFor(() => expect(startButton()).toBeEnabled());
  expect(stored()).toBeNull();
});

it("offers the current program when it changed before the start arrived", async () => {
  actions.start.mockResolvedValueOnce({ status: "changed" });
  await start();
  await screen.findByText(/O programa mudou/);
  click("Usar o programa atual");
  await waitFor(() => expect(stored()!.start).toBeUndefined());
  expect(actions.start.mock.calls[1]![0].planRevision).toBeNull();
});

it("discards on the server a start that was still on its way", async () => {
  let answer!: (result: WorkoutStartResult) => void;
  actions.start.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await start();
  click(/^Mais ações/);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Descartar treino" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Descartar treino" }),
  );
  answer({ ...started, activityId: otherId });
  await waitFor(() =>
    expect(actions.run).toHaveBeenCalledWith(
      expect.objectContaining({ activityId: otherId, kind: "discard" }),
    ),
  );
  expect(window.localStorage).toHaveLength(0);
});

it("records a pending start before it finishes the workout", async () => {
  actions.start.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("off"));
  await start();
  await screen.findAllByText(WAITING);
  click(/^Finalizar atividade/);
  await waitFor(() => expect(actions.start).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(await screen.findByText(/O servidor não respondeu/)).toBeVisible();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /^Finalizar/ })).not.toHaveAttribute("aria-busy"),
  );
  expect(stored()!.status).toBe("in_progress");
  click(/^Finalizar atividade/);
  expect(await screen.findByRole("dialog", { name: "Finalizar atividade" })).toBeVisible();
  expect(stored()!.start).toBeUndefined();
});

it("keeps the cards when the workout ends, and corrects an exercise on them", async () => {
  const recorded: TrainingActivityDto = {
    ...activity,
    status: "completed",
    revision: 1,
    startedAt,
    completedAt: "2026-09-17T15:00:00.000Z",
    structured: {
      preparation: null,
      main: {
        ...main,
        exercises: [
          {
            ...main.exercises[0]!,
            prescriptionId: "recorded",
            revision: 1,
            sets: [
              {
                setNumber: 1,
                status: "completed",
                confirmed: true,
                value: 10,
                leftValue: null,
                rightValue: null,
                directionValues: null,
                loadKg: "40",
                revision: 1,
              },
            ],
          },
        ],
      },
    },
  };
  const onFinished = vi.fn();
  const view = await start({ onFinished });
  const card = screen.getByText("Agachamento").closest("li");
  await waitFor(() => expect(stored()!.start).toBeUndefined());
  click(/^Finalizar atividade/);
  const dialog = await screen.findByRole("dialog", { name: "Finalizar atividade" });
  await waitFor(() => expect(within(dialog).getByLabelText("Intensidade")).toBeEnabled());
  fireEvent.change(within(dialog).getByLabelText("Intensidade"), { target: { value: "high" } });
  fireEvent.change(within(dialog).getByLabelText(/^Disposição/), { target: { value: "normal" } });
  click("Salvar registro");
  click("Finalizar");
  await waitFor(() => expect(onFinished).toHaveBeenCalledWith({ activityId, civilDate: date }));
  // The page has not brought the record yet, and the start must not come back meanwhile.
  expect(screen.queryByRole("button", { name: "Iniciar treino" })).toBeNull();
  expect(screen.getByText("Agachamento").closest("li")).toBe(card);

  view.rerender(container({ activity: recorded, onFinished }));
  expect(screen.getByText("Agachamento").closest("li")).toBe(card);
  expect(screen.getByRole("button", { name: "Corrigir avaliação" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
  const [shown] = screen.getAllByLabelText("Série 1 Repetições");
  expect(shown).toBeDisabled();
  expect(shown).toHaveValue(10);
  click("Corrigir exercício");
  const form = card!.querySelector("form")!;
  fireEvent.change(within(form).getByLabelText("Série 1 Repetições"), { target: { value: "9" } });
  router.refresh.mockClear();
  click("Salvar correção");
  await waitFor(() => expect(actions.saveExercise).toHaveBeenCalledOnce());
  await waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
});

it("keeps the prescription, the switch, and the note of the workout", async () => {
  await openRunning();
  expect(screen.getByText("Anterior")).toBeTruthy();
  // What is planned shows inside the empty field.
  expect(screen.getByLabelText(/^Série 1 Repet/).getAttribute("placeholder")).toBe("8–12");
  click("Nota");
  const note = screen.getByRole("textbox", { name: "Nota" });
  expect(note).toHaveProperty("value", "Joelho ok");
  fireEvent.change(note, { target: { value: "Subir carga" } });
  click("Salvar");
  expect(stored()!.exercises["main:squat"]!.comment).toBe("Subir carga");
  fireEvent.click(screen.getByRole("switch"));
  expect(stored()!.run!.completed).toEqual({ i1: true });
  expect(actions.run).not.toHaveBeenCalled();
});

it("starts the rest of the set on the check, without asking for a scope", async () => {
  await openRunning();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(stored()!.run!.sets[key]!.confirmed).toBe(true);
  expect(stored()!.run!.rest!.key).toBe(key);
  expect(actions.run).not.toHaveBeenCalled();
});

it("shows only the header of a finished exercise until the workout is edited", async () => {
  await openRunning({ completed: true });
  expect(screen.queryByText("Anterior")).toBeNull();
  expect(screen.queryByRole("button", { name: "Adicionar série" })).toBeNull();
  expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  openEdit();
  expect(screen.getByText("Anterior")).toBeTruthy();
});

it("adds a set to this workout only, without an edit or a question", async () => {
  await openRunning();
  click("Adicionar série");
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Adicionar série" }),
  );
  await waitFor(() => expect(actions.run).toHaveBeenCalledOnce());
  const { kind, steps, scope } = actions.run.mock.calls[0]![0];
  expect(kind).toBe("edit");
  expect(steps!.map((step) => step.change.kind)).toEqual(["addSet"]);
  expect(scope).toBe("today");
  expect(screen.queryByText("Somente neste treino")).toBeNull();
});

it("shows what changes the workout only while it is edited, and locks the records", async () => {
  await openRunning();
  const load = () => screen.getByLabelText(/^Série 1 Carga/);
  expect(screen.queryByRole("button", { name: "Remover Série 1" })).toBeNull();
  expect(screen.queryByLabelText(restField)).toBeNull();
  expect(screen.queryByRole("button", { name: "Adicionar exercício" })).toBeNull();
  expect(load()).toHaveProperty("disabled", false);
  // A row that cannot move must not read as a disabled control.
  expect(load().closest("[aria-disabled=true], [role=button]")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Mover/ })).toBeNull();
  openEdit();
  expect(screen.queryByRole("button", { name: /^Finalizar/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Remover Série 1" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Adicionar exercício" })).toBeTruthy();
  expect(screen.getByLabelText(restField)).toHaveProperty("value", "90");
  expect(load()).toHaveProperty("disabled", true);
  expect(load()).toHaveProperty("value", "40");
  expect(screen.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true");
  click("Cancelar");
  expect(screen.queryByRole("button", { name: "Remover Série 1" })).toBeNull();
  expect(screen.getByRole("button", { name: /^Finalizar/ })).toBeTruthy();
});

/** What a person sees as the same screen: its title, its cards, and the fields in them. */
const screenParts = () => [
  document.querySelector("article"),
  document.querySelector("h1"),
  screen.getByText("Agachamento"),
  screen.getByText("Agachamento").closest("li"),
  screen.getByLabelText(/^Série 1 Carga/),
  screen.getByLabelText(/^Série 1 Carga/).closest("li"),
];

it("keeps the title, the cards, and the fields when an edit of the workout opens and closes", async () => {
  await openRunning();
  const parts = screenParts();
  openEdit();
  expect(screen.getByRole("button", { name: /^Mover/ })).toBeTruthy();
  screenParts().forEach((part, index) => expect(part).toBe(parts[index]));
  click("Cancelar");
  await act(async () => {});
  screenParts().forEach((part, index) => expect(part).toBe(parts[index]));
  // The drag library must leave nothing on a row that stays in place.
  for (const row of document.querySelectorAll("li"))
    expect(
      row.getAttributeNames().filter((name) => /^(role|tabindex|aria-(?!label$))/.test(name)),
    ).toEqual([]);
});

it("keeps the title when the server records the start and the name can change", async () => {
  await start({ activity: { ...activity, planVersionId: "v1" } });
  const title = document.querySelector("h1");
  expect(await screen.findByRole("button", { name: /^Renomear/ })).toBeVisible();
  expect(document.querySelector("h1")).toBe(title);
});

it("asks once, on save, where all the changes apply", async () => {
  await openRunning();
  openEdit();
  for (const value of ["60", "75"]) {
    fireEvent.change(screen.getByLabelText(restField), { target: { value } });
    fireEvent.blur(screen.getByLabelText(restField));
  }
  click("Remover Série 1");
  expect(actions.run).not.toHaveBeenCalled();
  click("Salvar");
  fireEvent.click(await screen.findByRole("button", { name: "Neste e nos próximos" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull());
  expect(actions.run).toHaveBeenCalledTimes(1);
  const { steps, scope } = actions.run.mock.calls[0]![0];
  expect(steps!.map((step) => step.change.kind)).toEqual(["editRest", "removeSet"]);
  expect(steps![0]!.next[0]!.sets[0]!.restSeconds).toBe(75);
  expect(scope).toBe("future");
});

it("keeps the changes on the screen when saving fails", async () => {
  await openRunning();
  actions.run.mockResolvedValue({ status: "invalid" });
  openEdit();
  click("Remover Série 1");
  click("Salvar");
  fireEvent.click(await screen.findByRole("button", { name: "Somente neste treino" }));
  expect(await screen.findByText(/Não foi possível salvar a mudança/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Salvar" })).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
});

it("closes an edit without changes, without a question", async () => {
  await openRunning();
  openEdit();
  click("Salvar");
  expect(screen.getByRole("button", { name: /^Mais ações/ })).toHaveFocus();
  expect(actions.run).not.toHaveBeenCalled();
});

it("warns before removing a checked set", async () => {
  await openRunning({ confirmed: true });
  openEdit();
  click("Remover Série 1");
  const dialog = screen.getByRole("dialog");
  expect(screen.getByLabelText(/^Série 1 Carga/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Remover" }));
  expect(screen.queryByLabelText(/^Série 1 Carga/)).toBeNull();
});

const goBack = () => fireEvent.click(screen.getByRole("link", { name: "Voltar" }));
async function changeRestAndGoBack() {
  await openRunning();
  openEdit();
  const rest = screen.getByLabelText(restField);
  fireEvent.change(rest, { target: { value: "30" } });
  fireEvent.blur(rest);
  goBack();
}

it("goes back at once, without a question, while the workout runs", async () => {
  await openRunning();
  goBack();
  openEdit();
  goBack();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(stored()!.status).toBe("in_progress");
});

it("goes back after the changes of the edit are saved", async () => {
  await changeRestAndGoBack();
  expect(router.push).not.toHaveBeenCalled();
  click("Salvar alterações");
  fireEvent.click(await screen.findByRole("button", { name: "Somente neste treino" }));
  await waitFor(() => expect(router.push).toHaveBeenCalledExactlyOnceWith("/workout"));
  expect(actions.run).toHaveBeenCalled();
});

it("goes back without saving when the changes of the edit are discarded", async () => {
  await changeRestAndGoBack();
  click("Descartar alterações");
  expect(router.push).toHaveBeenCalledOnce();
  expect(actions.run).not.toHaveBeenCalled();
});

it("stays in the edit when its save fails on the way back", async () => {
  await changeRestAndGoBack();
  actions.run.mockResolvedValue({ status: "conflict" });
  click("Salvar alterações");
  fireEvent.click(await screen.findByRole("button", { name: "Somente neste treino" }));
  await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
  expect(router.push).not.toHaveBeenCalled();
});

it("pauses only after the start, and records nothing until the workout goes on", async () => {
  render(container());
  await waitFor(() => expect(startButton()).toBeEnabled());
  expect(screen.queryByRole("button", { name: "Pausar treino" })).toBeNull();
  cleanup();

  await openRunning();
  const load = screen.getByLabelText(/^Série 1 Carga/);
  const card = load.closest("li");
  fireEvent.change(load, { target: { value: "42" } });
  const pause = screen.getByRole("button", { name: "Pausar treino" });
  pause.focus();
  fireEvent.click(pause);

  const resume = screen.getByRole("button", { name: "Continuar treino" });
  expect(resume).toHaveFocus();
  expect(stored()!.status).toBe("paused");
  expect(actions.run).toHaveBeenCalledWith(expect.objectContaining({ kind: "pause" }));
  expect(load.closest("li")).toBe(card);
  expect(load).toBeDisabled();
  expect(load).toHaveValue(42);
  expect(screen.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("switch")).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "Adicionar série" })).toBeDisabled();
  expect(editItem()).toHaveAttribute("aria-disabled", "true");

  fireEvent.click(resume);
  expect(stored()!.status).toBe("in_progress");
  expect(load).toBeEnabled();
  expect(stored()!.run!.sets[key]!.loadKg).toBe("42");
});

it("stays paused when the finish is closed without saving", async () => {
  await openRunning();
  click(/^Finalizar atividade/);
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getAllByRole("button", { name: /Fechar|Cancelar|Voltar/ })[0]!);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(stored()!.status).toBe("paused");
  expect(screen.getByLabelText(/^Série 1 Carga/)).toBeDisabled();
  click("Continuar treino");
  expect(stored()!.status).toBe("in_progress");
});

it("stops the rest with the workout and goes on with the time that was left", async () => {
  await openRunning();
  fireEvent.click(screen.getByRole("checkbox"));
  const before = stored()!.run!.rest!.endsAt;
  click("Pausar treino");
  expect(screen.queryByRole("region", { name: "Descanso" })).toBeNull();
  vi.setSystemTime(Date.now() + 60_000);
  click("Continuar treino");
  const gained = stored()!.run!.rest!.endsAt - before;
  expect(gained).toBeGreaterThanOrEqual(60_000);
  expect(gained).toBeLessThan(62_000);
});
