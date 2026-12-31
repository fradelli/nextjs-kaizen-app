import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from "../../../../../../../tests/support/render-localized";
import { useScheduleMutations } from "./use-schedule-mutations";
import type {
  ScheduleCommandInput,
  ScheduleResult,
  SchedulePatch,
} from "../../../../application/schedule-command";
import { toast } from "@fradelli/ui/toast";
vi.mock("@fradelli/ui/toast", () => ({ toast: { add: vi.fn() } }));
afterEach(cleanup);
const command: ScheduleCommandInput = {
  kind: "move_activity",
  activityId: "activity",
  expectedRevision: 0,
  startsAt: "2026-11-30T12:00:00Z",
  policy: "keep",
};
const patch: SchedulePatch = {
  groups: [],
  todos: [],
  tags: [],
  removedGroupIds: [],
  removedTodoIds: [],
};
it("serializes different writes, deduplicates an in-flight replay, and applies snapshots in order", async () => {
  let resolve!: (value: ScheduleResult) => void;
  const mutate = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<ScheduleResult>((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValue({
      status: "saved",
      id: "activity",
      revision: 2,
      affectedDates: [],
      patch: { ...patch, tags: [] },
    });
  const applyPatch = vi.fn();
  const { result } = renderHook(() =>
    useScheduleMutations({ mutate, applyPatch, closeEditor: vi.fn() }),
  );
  let first!: ReturnType<typeof result.current.saveMutation>,
    same!: typeof first,
    second!: typeof first;
  act(() => {
    first = result.current.saveMutation(command);
    same = result.current.saveMutation(command);
    second = result.current.saveMutation({ ...command, expectedRevision: 1 });
  });
  expect(first).toBe(same);
  await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
  expect(applyPatch).not.toHaveBeenCalled();
  await act(async () => {
    resolve({ status: "saved", id: "activity", revision: 1, affectedDates: [], patch });
    await first;
    await second;
  });
  expect(mutate).toHaveBeenCalledTimes(2);
  expect(applyPatch.mock.calls[0][0]).toBe(patch);
  expect(applyPatch).toHaveBeenCalledTimes(2);
  expect(result.current.pending).toBe(false);
});
it("retries an uncertain gesture with its original operation ID without confirming optimistically", async () => {
  const mutate = vi
    .fn()
    .mockRejectedValueOnce(new Error("response lost"))
    .mockResolvedValue({ status: "saved", id: "activity", revision: 1, affectedDates: [], patch });
  const applyPatch = vi.fn(),
    closeEditor = vi.fn();
  const { result } = renderHook(() => useScheduleMutations({ mutate, applyPatch, closeEditor }));
  await act(async () => {
    expect(await result.current.saveMutation(command)).toBeNull();
  });
  expect(applyPatch).not.toHaveBeenCalled();
  expect(closeEditor).not.toHaveBeenCalled();
  await act(async () => {
    await result.current.saveMutation(command);
  });
  expect(mutate.mock.calls[0][0]).toEqual(mutate.mock.calls[1][0]);
  expect(applyPatch).toHaveBeenCalledOnce();
});

it("gives the reason of a refused write to the form that asked for it", async () => {
  vi.mocked(toast.add).mockClear();
  const mutate = vi
    .fn()
    .mockResolvedValueOnce({ status: "invalid", code: "occupied" })
    .mockResolvedValueOnce({ status: "conflict", code: "revision_changed" })
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ status: "missing", code: "activity_missing" });
  const { result } = renderHook(() =>
    useScheduleMutations({ mutate, applyPatch: vi.fn(), closeEditor: vi.fn() }),
  );
  const onRefused = vi.fn();
  const save = () => act(() => result.current.saveMutation(command, { onRefused }));
  for (const refusal of [
    { error: "occupied", code: "occupied" },
    { error: "conflict", code: "revision_changed" },
    { error: "unavailable" },
  ]) {
    await expect(save()).resolves.toBeNull();
    expect(onRefused).toHaveBeenLastCalledWith(refusal);
  }
  expect(toast.add).not.toHaveBeenCalled();
  // The form may leave the screen with the missing record.
  await save();
  expect(toast.add).toHaveBeenCalledOnce();
});
