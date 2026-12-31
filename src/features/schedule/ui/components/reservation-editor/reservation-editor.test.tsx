import { afterEach, describe, expect, it, vi } from "vitest";
import {
  activityFixture,
  reservationFixture,
} from "../../../../../../tests/support/schedule-fixtures";
import {
  act,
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
const field = (name: string) => screen.getByLabelText(name);
const change = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const save = () => screen.getByRole("button", { name: "Salvar" });

describe("reservation editor", () => {
  it("moves and resizes one task with the command of the gesture", async () => {
    state.saveMutation.mockResolvedValueOnce({ status: "saved" });
    render(<ReservationEditor reservation={task} />);
    expect(save()).toBeDisabled();
    change("Início", "10:30");
    change("Fim", "11:15");
    fireEvent.click(save());
    await vi.waitFor(() => expect(state.saveMutation).toHaveBeenCalledOnce());
    expect(state.saveMutation).toHaveBeenCalledWith(
      {
        kind: "place_reservation",
        reservationId: "reservation",
        expectedRevision: 5,
        startsAt: "2026-11-30T13:30:00.000Z",
        endsAt: "2026-11-30T14:15:00.000Z",
        parent: { activityId: "block", expectedRevision: 4 },
      },
      expect.objectContaining({ onRefused: expect.any(Function) }),
    );
    await vi.waitFor(() => expect(state.setEditor).toHaveBeenCalledWith(null));
  });

  it("chooses another block or none, and refuses a time outside the block", async () => {
    render(<ReservationEditor reservation={task} />);
    change("Fim", "12:30");
    fireEvent.blur(field("Fim"));
    expect(await screen.findByRole("alert")).toHaveTextContent("não cabe neste bloco");
    expect(field("Bloco de destino")).toBeInvalid();
    change("Bloco de destino", "none");
    await vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    fireEvent.click(save());
    await vi.waitFor(() =>
      expect(state.saveMutation).toHaveBeenCalledWith(
        expect.objectContaining({ parent: null }),
        expect.anything(),
      ),
    );
  });

  it.each([
    ["Fim", "11:00"],
    ["Início", "09:00"],
  ])("marks an end before the start, and correcting %s clears it", async (name, value) => {
    render(<ReservationEditor reservation={task} />);
    change("Fim", "09:30");
    fireEvent.blur(field("Fim"));
    expect(await screen.findByRole("alert")).toHaveTextContent("depois do início");
    expect(field("Fim")).toBeInvalid();
    change(name, value);
    await vi.waitFor(() => expect(field("Fim")).toBeValid());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("waits for the end before checking a new start, and checks both on saving", async () => {
    render(<ReservationEditor reservation={task} />);
    change("Início", "11:00");
    await act(async () => fireEvent.blur(field("Início")));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(save()).toBeEnabled();
    fireEvent.click(save());
    await vi.waitFor(() => expect(field("Fim")).toHaveFocus());
    expect(state.saveMutation).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Fim: O fim precisa ser depois do início." }),
    ).toBeInTheDocument();
  });

  it("marks an empty date when the person leaves it, and focuses the first on saving", async () => {
    render(<ReservationEditor reservation={task} />);
    change("Data final", "");
    fireEvent.blur(field("Data final"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Informe uma data válida.");
    change("Data inicial", "");
    fireEvent.click(save());
    await vi.waitFor(() => expect(field("Data inicial")).toHaveFocus());
    expect(screen.getByRole("group", { name: /^2 campos/ })).toBeInTheDocument();
    expect(state.saveMutation).not.toHaveBeenCalled();
  });

  it("shows a refusal of the server at its field until the interval changes", async () => {
    state.saveMutation.mockImplementationOnce(async (_command, { onRefused }) => {
      onRefused({ error: "occupied", code: "occupied" });
      return null;
    });
    render(<ReservationEditor reservation={task} />);
    // The focus goes from the end to the block, which must not clear the refusal.
    field("Fim").focus();
    change("Fim", "11:00");
    fireEvent.click(save());
    await vi.waitFor(() => expect(field("Bloco de destino")).toHaveFocus());
    await act(async () => {});
    expect(field("Bloco de destino")).toBeInvalid();
    expect(field("Fim")).toHaveValue("11:00");
    change("Fim", "10:45");
    await vi.waitFor(() => expect(field("Bloco de destino")).toBeValid());
  });

  it("keeps what was typed after a conflict, and saves over the new version", async () => {
    let refuse!: () => void;
    state.saveMutation.mockImplementationOnce(async (_command, { onRefused }) => {
      refuse = () => onRefused({ error: "conflict", code: "revision_changed" });
      return null;
    });
    const { rerender } = render(<ReservationEditor reservation={task} />);
    change("Fim", "11:00");
    fireEvent.click(save());
    await vi.waitFor(() => expect(state.saveMutation).toHaveBeenCalledOnce());
    const latest = { ...task, revision: 6, endsAt: "2026-11-30T13:45:00.000Z" };
    act(() => {
      refuse();
      rerender(<ReservationEditor reservation={latest} />);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Os dados mudaram.");
    expect(field("Fim")).toHaveValue("11:00");
    fireEvent.click(save());
    await vi.waitFor(() =>
      expect(state.saveMutation).toHaveBeenLastCalledWith(
        expect.objectContaining({ expectedRevision: 6 }),
        expect.anything(),
      ),
    );
  });

  it("restarts from the saved values when a gesture changes the task", () => {
    const { rerender } = render(<ReservationEditor reservation={task} />);
    change("Fim", "11:00");
    rerender(
      <ReservationEditor
        reservation={{ ...task, revision: 6, endsAt: "2026-11-30T13:45:00.000Z" }}
      />,
    );
    expect(field("Fim")).toHaveValue("10:45");
  });

  it("keeps what was typed offline and explains why it cannot save", async () => {
    connection.online = false;
    render(<ReservationEditor reservation={task} />);
    expect(screen.getByRole("status")).toHaveTextContent("Sem internet");
    change("Início", "10:30");
    change("Fim", "11:00");
    expect(save()).toBeDisabled();
    await act(async () => fireEvent.submit(save().closest("form")!));
    expect(state.saveMutation).not.toHaveBeenCalled();
    expect(field("Início")).toHaveValue("10:30");
  });

  it("keeps the editor open when the save fails", async () => {
    state.saveMutation.mockResolvedValueOnce(null);
    render(<ReservationEditor reservation={task} />);
    change("Fim", "10:45");
    fireEvent.click(save());
    await vi.waitFor(() => expect(state.saveMutation).toHaveBeenCalled());
    expect(state.setEditor).not.toHaveBeenCalled();
    expect(field("Fim")).toHaveValue("10:45");
  });
});
