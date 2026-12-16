import { afterEach, describe, expect, it, vi } from "vitest";
import {
  activityFixture,
  reservationFixture,
} from "../../../../../../tests/support/schedule-fixtures";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "../../../../../../tests/support/render-localized";

const state = vi.hoisted(() => ({
  saveMutation: vi.fn(),
  submit: vi.fn(),
  setEditor: vi.fn(),
  pending: false,
  range: { activities: [] as unknown[], reservations: [] as unknown[] },
}));
const connection = vi.hoisted(() => ({ online: true }));
vi.mock("../schedule-workspace/schedule-workspace.context", () => ({
  useScheduleWorkspace: () => state,
}));
vi.mock("../../hooks/use-online", () => ({ useOnline: () => connection.online }));
vi.mock("../schedule-clock/schedule-clock", () => ({
  ScheduleClock: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: string;
    onChange: (v: string) => void;
  }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
}));
vi.mock(
  "../schedule-select/schedule-select",
  () => import("../../../../../../tests/support/schedule-select.mock"),
);

import { ReservationEditor } from "./reservation-editor";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  connection.online = true;
});

// The block goes from 09:00 to 12:00 and the task from 10:00 to 10:30, in Sao Paulo.
const block = activityFixture();
const other = activityFixture({ id: "other", title: "Study", revision: 1 });
const task = reservationFixture({ revision: 5 });
state.range = { activities: [block, other], reservations: [task] };
const field = (name: string) => screen.getByRole("textbox", { name });
const save = () => screen.getByRole("button", { name: "Salvar" });

describe("reservation editor", () => {
  it("moves and resizes one task with the command of the gesture", async () => {
    state.saveMutation.mockResolvedValueOnce({ status: "saved" });
    render(<ReservationEditor reservation={task} />);
    expect(save()).toBeDisabled();
    fireEvent.change(field("Início"), { target: { value: "10:30" } });
    fireEvent.change(field("Fim"), { target: { value: "11:15" } });
    fireEvent.click(save());
    expect(state.saveMutation).toHaveBeenCalledExactlyOnceWith({
      kind: "place_reservation",
      reservationId: "reservation",
      expectedRevision: 5,
      startsAt: "2026-11-30T13:30:00.000Z",
      endsAt: "2026-11-30T14:15:00.000Z",
      parent: { activityId: "block", expectedRevision: 4 },
    });
    await vi.waitFor(() => expect(state.setEditor).toHaveBeenCalledWith(null));
  });

  it("chooses another block or none, and refuses a time outside the block", () => {
    render(<ReservationEditor reservation={task} />);
    fireEvent.change(field("Fim"), { target: { value: "12:30" } });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(save()).toBeDisabled();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "none" } });
    fireEvent.click(save());
    expect(state.saveMutation).toHaveBeenCalledWith(expect.objectContaining({ parent: null }));
  });

  it("keeps what was typed offline and explains why it cannot save", () => {
    connection.online = false;
    render(<ReservationEditor reservation={task} />);
    expect(screen.getByRole("status")).toHaveTextContent("Sem internet");
    fireEvent.change(field("Início"), { target: { value: "10:30" } });
    fireEvent.change(field("Fim"), { target: { value: "11:00" } });
    expect(save()).toBeDisabled();
    fireEvent.submit(save().closest("form")!);
    expect(state.saveMutation).not.toHaveBeenCalled();
    expect(field("Início")).toHaveValue("10:30");
  });

  it("keeps the editor open when the save fails", async () => {
    state.saveMutation.mockResolvedValueOnce(null);
    render(<ReservationEditor reservation={task} />);
    fireEvent.change(field("Fim"), { target: { value: "10:45" } });
    fireEvent.click(save());
    await vi.waitFor(() => expect(state.saveMutation).toHaveBeenCalled());
    expect(state.setEditor).not.toHaveBeenCalled();
    expect(field("Fim")).toHaveValue("10:45");
  });
});
