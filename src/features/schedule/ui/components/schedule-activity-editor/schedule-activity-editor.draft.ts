import type { ScheduleInputOf } from "../../../application/schedule-command";
import type { ScheduleActivity } from "../../../application/schedule-range";
import { localParts, toInstant } from "../../schedule-format";
import type { ActivityEditor } from "../schedule-workspace/schedule-workspace.types";

export type ActivityDraft = {
  title: string;
  tagId: string | null;
  untimed: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
};

/** Fields of the saved activity, or of the interval selected for a new one. */
export function activityDraft(
  editor: ActivityEditor,
  activity: ScheduleActivity | undefined,
): ActivityDraft {
  const start = activity?.startsAt ? localParts(activity.startsAt) : null;
  const end = activity?.endsAt ? localParts(activity.endsAt) : null;
  return {
    title: activity?.title ?? "",
    tagId: activity?.tagId ?? null,
    untimed: Boolean(activity?.scheduledDate),
    startDate: start?.date ?? activity?.scheduledDate ?? editor.date,
    startTime: start?.time ?? editor.start ?? "09:00",
    endDate: end?.date ?? editor.endDate ?? editor.date,
    endTime: end?.time ?? editor.end ?? "10:00",
  };
}

export function createCommand(draft: ActivityDraft): ScheduleInputOf<"create_activity"> {
  return { kind: "create_activity", ...fields(draft) };
}

export function updateCommand(
  draft: ActivityDraft,
  activity: ScheduleActivity,
): ScheduleInputOf<"update_activity"> {
  return {
    kind: "update_activity",
    activityId: activity.id,
    expectedRevision: activity.revision,
    policy: "keep",
    ...fields(draft),
  };
}

/** A new start moves a block away from its linked items. */
export function movesLinkedItems(
  activity: ScheduleActivity,
  command: ScheduleInputOf<"update_activity">,
) {
  return (
    activity.linkedCount > 0 && activity.startsAt !== null && activity.startsAt !== command.startsAt
  );
}

function fields(draft: ActivityDraft) {
  const { title, tagId, untimed } = draft;
  return {
    title,
    tagId,
    scheduledDate: untimed ? draft.startDate : null,
    startsAt: untimed ? null : toInstant(draft.startDate, draft.startTime),
    endsAt: untimed ? null : toInstant(draft.endDate, draft.endTime),
  };
}
