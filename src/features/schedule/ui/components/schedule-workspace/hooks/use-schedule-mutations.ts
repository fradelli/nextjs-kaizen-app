import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@fradelli/ui/toast";
import type {
  ScheduleCommand,
  ScheduleCommandInput,
  SchedulePatch,
  ScheduleResult,
  ScheduleSaved,
} from "../../../../application/schedule-command";

type MutationOptions = {
  mutate: (command: ScheduleCommand) => Promise<ScheduleResult>;
  applyPatch: (patch: SchedulePatch) => void;
  closeEditor: () => void;
};
type Attempt = { operationId: string; running: Promise<ScheduleSaved | null> | null };

export function useScheduleMutations({ mutate, applyPatch, closeEditor }: MutationOptions) {
  const t = useTranslations("schedule");
  const [pendingCount, setPendingCount] = useState(0);
  // Patches apply in request order; overlapping responses must not roll the page back.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // A retry after a lost response repeats the operation, so that it does not apply twice.
  const attempts = useRef(new Map<string, Attempt>());
  const notify = (error: ErrorKey) => toast.add({ title: t(`errors.${error}`), type: "error" });

  async function run(key: string, command: ScheduleCommand) {
    try {
      const result = await mutate(command);
      if (result.patch) applyPatch(result.patch);
      if (result.status === "saved" || result.status === "conflict") attempts.current.delete(key);
      if (result.status === "saved") return result;
      notify(errorOf(result));
    } catch {
      notify("unavailable");
    }
    return null;
  }

  function saveMutation(input: ScheduleCommandInput): Promise<ScheduleSaved | null> {
    const key = JSON.stringify(input);
    const attempt = attempts.current.get(key) ?? {
      operationId: crypto.randomUUID(),
      running: null,
    };
    if (attempt.running) return attempt.running;
    attempts.current.set(key, attempt);
    setPendingCount((count) => count + 1);
    const command = { ...input, operationId: attempt.operationId };
    const running = queue.current
      .then(() => run(key, command))
      .finally(() => {
        attempt.running = null;
        setPendingCount((count) => count - 1);
      });
    attempt.running = running;
    queue.current = running;
    return running;
  }

  function submit(command: ScheduleCommandInput, close = true) {
    void saveMutation(command).then((result) => {
      if (result && close) closeEditor();
    });
  }
  return { pending: pendingCount > 0, submit, saveMutation };
}

type ErrorKey = "conflict" | "occupied" | "invalid" | "unavailable";

function errorOf(result: Exclude<ScheduleResult, { status: "saved" }>): ErrorKey {
  if (result.status === "conflict") return "conflict";
  return result.code === "occupied" ? "occupied" : "invalid";
}
