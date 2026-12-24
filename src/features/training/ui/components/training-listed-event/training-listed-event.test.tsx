import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import type { TrainingActivityDto, TrainingDayDto } from "../../../application/training-dto";
import type { TrainingDayFormActions } from "../../training-action.types";
import { TrainingListedEvent } from "./training-listed-event";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const session = {
  role: "main",
  sessionId: "mobility-session",
  name: "Mobilidade guiada",
  targetDurationMinutes: 30,
  shortDurationMinutes: null,
  intensity: null,
  notes: null,
  exercises: [],
} as const;
const mobility: TrainingActivityDto = {
  id: "11111111-1111-4111-8111-111111111111",
  type: "mobility",
  source: "manual",
  role: "primary",
  name: "Mobilidade",
  sport: null,
  status: "scheduled",
  plannedStartTime: null,
  plannedEndTime: null,
  plannedDurationMinutes: null,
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
  hasSession: false,
  structured: null,
  preparations: [],
};
const action = vi.fn<TrainingDayFormActions["controlActivity"]>(async () => ({
  status: "saved",
  revision: 1,
}));

function renderListed(overrides: Partial<TrainingActivityDto> = {}) {
  const activity = { ...mobility, ...overrides };
  render(
    <TrainingListedEvent
      activity={activity}
      civilDate="2026-11-29"
      actions={{ controlActivity: action } as unknown as TrainingDayFormActions}
      loadTrainingDay={async () => ({ activities: [activity] }) as unknown as TrainingDayDto}
      onTrainingChanged={vi.fn()}
    />,
  );
  // The state appears only when the workout is loaded.
  return screen.findByText(overrides.status === "completed" ? "Concluído" : "Não iniciado");
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-30T18:00:00Z"));
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("mobility in the day list", () => {
  it("records a mobility without a session and asks only for the comment", async () => {
    await renderListed();
    expect(screen.queryByRole("button", { name: /^Iniciar/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Marcar como feito: Mobilidade" }));
    await waitFor(() => expect(screen.getByLabelText("Nota")).toBeEnabled());
    expect(screen.queryByLabelText("Intensidade")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar registro" }));
    await waitFor(() => expect(action).toHaveBeenCalledOnce());
    const formData = action.mock.calls[0]![1];
    expect(formData.get("action")).toBe("record_completed");
    expect(formData.get("intensity")).toBe("");
    expect(formData.get("energy")).toBe("");
  });

  it("shows the saved state when the schedule brings a new revision", async () => {
    let saved = mobility;
    const listed = () => (
      <TrainingListedEvent
        activity={saved}
        civilDate="2026-11-29"
        actions={{ controlActivity: action } as unknown as TrainingDayFormActions}
        loadTrainingDay={async () => ({ activities: [saved] }) as unknown as TrainingDayDto}
        onTrainingChanged={vi.fn()}
      />
    );
    const page = render(listed());
    await screen.findByText("Não iniciado");
    saved = { ...mobility, status: "completed", revision: 1 };
    page.rerender(listed());
    expect(await screen.findByText("Concluído")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Feito: Mobilidade" })).toBeChecked();
  });

  it("holds the clicks until the workout loads, and releases them when it fails", async () => {
    let fail = () => {};
    render(
      <TrainingListedEvent
        activity={mobility}
        civilDate="2026-11-29"
        actions={{ controlActivity: action } as unknown as TrainingDayFormActions}
        loadTrainingDay={() => new Promise((_, reject) => (fail = () => reject(new Error())))}
        onTrainingChanged={vi.fn()}
      />,
    );
    const card = screen.getByRole("article", { hidden: true });
    expect(card.closest("[inert]")).not.toBeNull();
    fail();
    await waitFor(() => expect(card.closest("[inert]")).toBeNull());
  });

  it("offers the correction of a recorded mobility", async () => {
    await renderListed({ status: "completed" });
    expect(screen.getByRole("checkbox", { name: "Feito: Mobilidade" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Corrigir avaliação" })).toBeInTheDocument();
  });

  it("links a mobility with a session to its execution", async () => {
    await renderListed({ hasSession: true, structured: { main: session, preparation: null } });
    expect(screen.getByRole("link", { name: /Mobilidade/ })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Iniciar/ })).not.toBeInTheDocument();
  });

  it("never shows a start without an action", async () => {
    await renderListed({ hasSession: undefined });
    expect(screen.queryByRole("button", { name: /^Iniciar/ })).not.toBeInTheDocument();
  });
});
