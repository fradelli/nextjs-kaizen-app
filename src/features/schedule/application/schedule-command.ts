import { z } from "zod";
import { scheduleColors } from "../domain/schedule-colors";

const id = z.uuid();
const revision = z.number().int().nonnegative();
const title = z.string().trim().min(1).max(200);
const instant = z.iso.datetime({ offset: true });
const envelope = { operationId: id };
const color = z.enum(scheduleColors);
const estimatedMinutes = z.number().int().positive().multipleOf(15).nullable();

export const scheduleCommandSchema = z.discriminatedUnion("kind", [
  z.object({
    ...envelope,
    kind: z.literal("delete_list"),
    listId: id,
    expectedRevision: revision,
    policy: z.enum(["keep", "remove"]),
  }),
  z.object({
    ...envelope,
    kind: z.literal("create_list"),
    name: title,
    colorKey: color.nullable(),
  }),
  z.object({
    ...envelope,
    kind: z.literal("create_todo"),
    listId: id.nullable(),
    title,
    estimatedMinutes,
  }),
  z.object({
    ...envelope,
    kind: z.literal("create_activity"),
    title,
    startsAt: instant.nullable().optional(),
    endsAt: instant.nullable().optional(),
    scheduledDate: z.iso.date().nullable().optional(),
    tagId: id.nullable().optional(),
  }),
  z.object({
    ...envelope,
    kind: z.literal("update_activity"),
    activityId: id,
    expectedRevision: revision,
    title,
    startsAt: instant.nullable(),
    endsAt: instant.nullable(),
    scheduledDate: z.iso.date().nullable(),
    tagId: id.nullable(),
    policy: z.enum(["shift", "keep"]),
  }),
  z.object({
    ...envelope,
    kind: z.literal("create_tag"),
    name: title,
    colorKey: color,
  }),
  z.object({
    ...envelope,
    kind: z.literal("update_tag"),
    tagId: id,
    expectedRevision: revision,
    name: title,
    colorKey: color,
  }),
  z.object({
    ...envelope,
    kind: z.literal("update_list"),
    listId: id,
    expectedRevision: revision,
    name: title,
    colorKey: color.nullable(),
  }),
  z.object({
    ...envelope,
    kind: z.literal("update_todo"),
    todoId: id,
    expectedRevision: revision,
    title,
    estimatedMinutes,
  }),
  z.object({
    ...envelope,
    kind: z.literal("remove_reservation"),
    reservationId: id,
    expectedRevision: revision,
  }),
  z.object({
    ...envelope,
    kind: z.literal("place_reservation"),
    reservationId: id,
    expectedRevision: revision,
    startsAt: instant,
    endsAt: instant,
    // The block that receives the task; without it the task is independent. Its revision also
    // detects a concurrent change of its interval or items.
    parent: z.object({ activityId: id, expectedRevision: revision }).nullable(),
  }),
  z.object({
    ...envelope,
    kind: z.literal("reserve"),
    todoId: id,
    expectedRevision: revision,
    parentActivityId: id,
    expectedParentRevision: revision,
    startsAt: instant,
  }),
  z.object({
    ...envelope,
    kind: z.literal("reserve_new"),
    todoId: id,
    expectedRevision: revision,
    startsAt: instant,
  }),
  z.object({
    ...envelope,
    kind: z.literal("complete"),
    todoId: id,
    expectedRevision: revision,
    completed: z.boolean(),
  }),
  z.object({
    ...envelope,
    kind: z.literal("change_list"),
    todoId: id,
    expectedRevision: revision,
    listId: id,
  }),
  z.object({
    ...envelope,
    kind: z.literal("move_activity"),
    activityId: id,
    expectedRevision: revision,
    startsAt: instant,
    policy: z.enum(["shift", "keep"]),
  }),
  z.object({
    ...envelope,
    kind: z.literal("place_activity"),
    activityId: id,
    expectedRevision: revision,
    startsAt: instant,
    endsAt: instant.optional(),
    // The parent revision also detects a concurrent change of its interval or items.
    parent: z.object({ activityId: id, expectedRevision: revision }).nullable(),
  }),
  z.object({
    ...envelope,
    kind: z.literal("resize_activity"),
    activityId: id,
    expectedRevision: revision,
    startsAt: instant,
    endsAt: instant,
  }),
  z.object({
    ...envelope,
    kind: z.literal("delete_activity"),
    activityId: id,
    expectedRevision: revision,
    policy: z.enum(["keep", "remove"]),
  }),
]);

export type * from "./schedule-command.types";

/** Record that a command changes, when it changes an existing one. */
export function scheduleCommandTarget(command: z.infer<typeof scheduleCommandSchema>) {
  if ("todoId" in command) return command.todoId;
  if ("listId" in command) return command.listId;
  if ("activityId" in command) return command.activityId;
  if ("tagId" in command && command.kind === "update_tag") return command.tagId;
  if ("reservationId" in command) return command.reservationId;
  return null;
}

export class ScheduleMutationError extends Error {
  constructor(
    readonly status: "invalid" | "conflict" | "missing",
    readonly code: string,
  ) {
    super(code);
  }
}
