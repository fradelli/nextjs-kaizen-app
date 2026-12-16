import type { ScheduleCommandInput } from "../application/schedule-command";
import {
  isDurationChanged,
  needsLinkedDecision,
  type CreateIntent,
  type MoveIntent,
  type ReservationIntent,
  type ReserveIntent,
  type ScheduleIntent,
} from "./schedule-intent";
import { intervalInstants } from "./schedule-minutes";

export type LinkedPolicy = "keep" | "shift";

/** Creation has no command here: the activity editor asks for the title first. */
export function intentCommand(
  intent: Exclude<ScheduleIntent, CreateIntent>,
  policy: LinkedPolicy = "keep",
): ScheduleCommandInput {
  switch (intent.kind) {
    case "move":
      return moveCommand(intent, policy);
    case "resize":
      return {
        kind: "resize_activity",
        activityId: intent.activity.id,
        expectedRevision: intent.activity.revision,
        ...intervalInstants(intent),
      };
    case "reserve":
      return reserveCommand(intent);
    case "reservation":
      return reservationCommand(intent);
    case "group":
      return {
        kind: "change_list",
        todoId: intent.todo.id,
        expectedRevision: intent.todo.revision,
        listId: intent.listId,
      };
  }
}

function moveCommand(intent: MoveIntent, policy: LinkedPolicy): ScheduleCommandInput {
  const { activity, parent } = intent;
  const { startsAt, endsAt } = intervalInstants(intent);
  const target = { activityId: activity.id, expectedRevision: activity.revision, startsAt };
  if (needsLinkedDecision(intent)) return { kind: "move_activity", ...target, policy };
  return {
    kind: "place_activity",
    ...target,
    ...(isDurationChanged(intent) ? { endsAt } : {}),
    parent: parent ? { activityId: parent.id, expectedRevision: parent.revision } : null,
  };
}

function reserveCommand(intent: ReserveIntent): ScheduleCommandInput {
  const { todo, parent } = intent;
  const { startsAt } = intervalInstants(intent);
  const target = { todoId: todo.id, expectedRevision: todo.revision, startsAt };
  if (!parent) return { kind: "reserve_new", ...target };
  return {
    kind: "reserve",
    ...target,
    parentActivityId: parent.id,
    expectedParentRevision: parent.revision,
  };
}

/** The editor and the gestures place a reservation with the same command. */
export function reservationCommand(intent: ReservationIntent): ScheduleCommandInput {
  const { reservation, parent } = intent;
  return {
    kind: "place_reservation",
    reservationId: reservation.id,
    expectedRevision: reservation.revision,
    ...intervalInstants(intent),
    parent: parent ? { activityId: parent.id, expectedRevision: parent.revision } : null,
  };
}
