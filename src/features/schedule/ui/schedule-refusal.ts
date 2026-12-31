import type { FormIssue } from "@/lib/forms/form-issues";
import type { ScheduleRefusal } from "./components/schedule-workspace/hooks/use-schedule-mutations";

type IssueRule = { field: string; message: ScheduleIssueMessage };
export type ScheduleIssueMessage =
  ScheduleRefusal["error"] | "fixedTagName" | "endBeforeStart" | "outsideBlock";

/** The server rules about one field of a form. Every other refusal is about the whole form. */
const fieldRules: Partial<Record<string, IssueRule>> = {
  immutable_tag: { field: "name", message: "fixedTagName" },
  invalid_interval: { field: "endTime", message: "endBeforeStart" },
  outside_parent: { field: "blockId", message: "outsideBlock" },
  nested_move_requires_review: { field: "blockId", message: "outsideBlock" },
  occupied: { field: "blockId", message: "occupied" },
};

/** The schedule refuses with one code, so a refusal is one issue. */
export function refusalIssue({
  error,
  code = error,
}: ScheduleRefusal): FormIssue & { message: ScheduleIssueMessage } {
  const { field, message } = fieldRules[code] ?? { field: "form", message: error };
  return { itemId: null, field, code, message };
}
