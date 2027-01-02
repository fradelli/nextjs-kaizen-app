import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../../../../../tests/support/render-localized";
import { ActiveTrainingBar } from "./active-training-bar";
import { readActiveTrainingDrafts } from "./active-training-bar.utils";
import { trainingActivityDraftKey } from "../../hooks/use-training-activity-draft/use-training-activity-draft.utils";
import type { WorkoutActions } from "../../training-action.types";
import type { TrainingActivityExecutionDraft } from "../../hooks/use-training-activity-draft/use-training-activity-draft.types";

let pathname = "/nutrition";
let search = "";
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
const runAction = vi.fn<WorkoutActions["run"]>();
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(search),
}));
const draft: TrainingActivityExecutionDraft = {
  version: 1,
  activityId: "one",
  civilDate: "2026-11-11",
  activityName: "Superiores",
  expectedRevision: 0,
  status: "in_progress",
  startedAt: "2026-11-11T12:00:00Z",
  intervals: [{ startedAt: "2026-11-11T12:00:00Z", endedAt: null }],
  exercises: {},
};
const run = { revision: 0, exercises: [], sets: {} };
const key = trainingActivityDraftKey(draft.civilDate, draft.activityId);
beforeEach(() => {
  router.refresh.mockClear();
  runAction.mockReset().mockResolvedValue({ status: "ok" });
  pathname = "/nutrition";
  search = "";
  localStorage.clear();
  localStorage.setItem(key, JSON.stringify(draft));
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function openDiscard() {
  await screen.findByRole("link", { name: /Voltar ao treino/ });
  fireEvent.click(screen.getByRole("button", { name: "Descartar execução" }));
  return within(screen.getByRole("dialog"));
}

describe("ActiveTrainingBar", () => {
  it("identifica execução ativa com indicador sem anunciar o cronômetro a cada segundo", async () => {
    render(<ActiveTrainingBar runAction={runAction} />);
    const indicator = await screen.findByRole("img", { name: "Em andamento" });
    expect(indicator).toHaveAttribute("data-pulse", "true");
    expect(indicator).toHaveAttribute("data-tone", "success");
    expect(screen.getByRole("complementary")).not.toHaveAttribute("aria-live");
  });
  it("mantém a retomada pausada com indicador estático e estado textual", async () => {
    localStorage.setItem(key, JSON.stringify({ ...draft, status: "paused" }));
    render(<ActiveTrainingBar runAction={runAction} />);
    const indicator = await screen.findByRole("img", { name: "Pausado" });
    expect(indicator).toHaveAttribute("data-pulse", "false");
    expect(indicator).toHaveAttribute("data-tone", "warning");
    expect(screen.getByRole("link", { name: /Voltar ao treino/ })).toHaveTextContent("Pausado");
  });
  it("recupera o treino após remontagem em outra página com a data de origem", async () => {
    const first = render(<ActiveTrainingBar runAction={runAction} />);
    expect(await screen.findByRole("link", { name: /Voltar ao treino/ })).toHaveAttribute(
      "href",
      "/workout/activity/one?date=2026-11-11",
    );
    first.unmount();
    pathname = "/workout";
    render(<ActiveTrainingBar runAction={runAction} />);
    expect(await screen.findByText(/Superiores/)).toBeInTheDocument();
  });
  it("leads to the program while only this device has the activity, and hides on that screen", async () => {
    const workout = { planId: "p1", planVersionId: "v1", workoutId: "w1" };
    localStorage.setItem(
      key,
      JSON.stringify({ ...draft, workout, start: { planRevision: 1, created: true } }),
    );
    pathname = "/programs/v1";
    search = "workout=other";
    const view = render(<ActiveTrainingBar runAction={runAction} />);
    expect(await screen.findByRole("link", { name: /Voltar ao treino/ })).toHaveAttribute(
      "href",
      "/programs/v1?workout=w1",
    );
    search = "workout=w1";
    view.rerender(<ActiveTrainingBar runAction={runAction} />);
    expect(screen.queryByRole("link", { name: /Voltar ao treino/ })).toBeNull();
  });
  it("mantém o rascunho ao cancelar e remove somente a execução após confirmar", async () => {
    localStorage.setItem("other-app", "keep");
    render(<ActiveTrainingBar runAction={runAction} />);
    let dialog = await openDiscard();
    fireEvent.click(dialog.getByRole("button", { name: "Manter execução" }));
    expect(localStorage.getItem(key)).not.toBeNull();
    dialog = await openDiscard();
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /Voltar ao treino/ })).not.toBeInTheDocument(),
    );
    expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem("other-app")).toBe("keep");
  });
  it("ends on the server a workout it recorded, before removing it from this device", async () => {
    localStorage.setItem(key, JSON.stringify({ ...draft, run }));
    let answer!: (result: { status: "ok" }) => void;
    runAction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(<ActiveTrainingBar runAction={runAction} />);
    const dialog = await openDiscard();
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    expect(runAction).toHaveBeenCalledExactlyOnceWith({
      activityId: "one",
      civilDate: "2026-11-11",
      startedAt: "2026-11-11T12:00:00Z",
      kind: "discard",
    });
    expect(localStorage.getItem(key)).not.toBeNull();
    answer({ status: "ok" });
    await waitFor(() => expect(localStorage.getItem(key)).toBeNull());
    expect(router.refresh).toHaveBeenCalledOnce();
  });
  it("keeps the workout when the server does not answer, and tries again", async () => {
    localStorage.setItem(key, JSON.stringify({ ...draft, run }));
    runAction.mockRejectedValueOnce(new Error("offline"));
    render(<ActiveTrainingBar runAction={runAction} />);
    const dialog = await openDiscard();
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Sem resposta do servidor");
    expect(localStorage.getItem(key)).not.toBeNull();
    // The server may have ended it although its answer was lost.
    runAction.mockResolvedValue({ status: "invalid" });
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    await waitFor(() => expect(localStorage.getItem(key)).toBeNull());
  });
  it("discards without the server a start it has not confirmed", async () => {
    localStorage.setItem(key, JSON.stringify({ ...draft, run, start: { planRevision: 1 } }));
    runAction.mockRejectedValue(new Error("offline"));
    render(<ActiveTrainingBar runAction={runAction} />);
    const dialog = await openDiscard();
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    await waitFor(() => expect(localStorage.getItem(key)).toBeNull());
    expect(runAction).toHaveBeenCalledOnce();
  });
  it("mantém o card e permite tentar novamente quando o armazenamento falha", async () => {
    render(<ActiveTrainingBar runAction={runAction} />);
    const dialog = await openDiscard();
    vi.spyOn(Storage.prototype, "removeItem").mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Não foi possível remover");
    expect(localStorage.getItem(key)).not.toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    await waitFor(() => expect(localStorage.getItem(key)).toBeNull());
  });
  it("exige nova confirmação se o rascunho mudar durante o diálogo", async () => {
    render(<ActiveTrainingBar runAction={runAction} />);
    const dialog = await openDiscard();
    localStorage.setItem(key, JSON.stringify({ ...draft, activityName: "Atualizado" }));
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("atualizada em outra tela");
    expect(localStorage.getItem(key)).not.toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Descartar execução" }));
    await waitFor(() => expect(localStorage.getItem(key)).toBeNull());
  });
  it("ignora dados inválidos e prioriza a execução em andamento sobre rascunhos pausados", () => {
    localStorage.setItem(
      trainingActivityDraftKey(draft.civilDate, "paused"),
      JSON.stringify({
        ...draft,
        activityId: "paused",
        status: "paused",
        startedAt: "2026-11-11T13:00:00Z",
      }),
    );
    localStorage.setItem("kaizen:training-draft:v1:invalid", "{");
    expect(readActiveTrainingDrafts(localStorage).map((item) => item.activityId)).toEqual([
      "one",
      "paused",
    ]);
  });
});
