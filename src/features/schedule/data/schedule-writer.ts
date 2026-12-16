import "server-only";
import type { ScheduleCommand, ScheduleSaved } from "../application/schedule-command";
import { placeActivity, resizeActivity } from "./schedule-activity-placement-writer";
import {
  createActivity,
  deleteActivity,
  moveActivity,
  updateActivity,
} from "./schedule-activity-writer";
import { createList, deleteList, updateList } from "./schedule-list-writer";
import {
  placeReservation,
  removeReservation,
  reserve,
  reserveInNewBlock,
} from "./schedule-reservation-writer";
import { createTag, updateTag } from "./schedule-tag-writer";
import { changeTodoList, completeTodo, createTodo, updateTodo } from "./schedule-todo-writer";
import type { WriteContext } from "./schedule-write.utils";

/** Runs one command inside the transaction of the caller. */
export function writeSchedule(
  context: WriteContext,
  command: ScheduleCommand,
): Promise<ScheduleSaved> {
  switch (command.kind) {
    case "create_list":
      return createList(context, command);
    case "update_list":
      return updateList(context, command);
    case "delete_list":
      return deleteList(context, command);
    case "create_tag":
      return createTag(context, command);
    case "update_tag":
      return updateTag(context, command);
    case "create_todo":
      return createTodo(context, command);
    case "update_todo":
      return updateTodo(context, command);
    case "complete":
      return completeTodo(context, command);
    case "change_list":
      return changeTodoList(context, command);
    case "reserve":
      return reserve(context, command);
    case "reserve_new":
      return reserveInNewBlock(context, command);
    case "place_reservation":
      return placeReservation(context, command);
    case "remove_reservation":
      return removeReservation(context, command);
    case "create_activity":
      return createActivity(context, command);
    case "update_activity":
      return updateActivity(context, command);
    case "place_activity":
      return placeActivity(context, command);
    case "resize_activity":
      return resizeActivity(context, command);
    case "move_activity":
      return moveActivity(context, command);
    case "delete_activity":
      return deleteActivity(context, command);
  }
}
