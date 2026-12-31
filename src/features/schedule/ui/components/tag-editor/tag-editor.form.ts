import { z } from "zod";
import type { ScheduleCommandInput, ScheduleTag } from "../../../application/schedule-command";
import { isScheduleColor, scheduleColors } from "../../../domain/schedule-colors";

export const tagNameMaximum = 200;

export function tagFormSchema(messages: { required: string; tooLong: string }) {
  return z.object({
    name: z.string().trim().min(1, messages.required).max(tagNameMaximum, messages.tooLong),
    colorKey: z.enum(scheduleColors),
  });
}
export type TagFormInput = z.input<ReturnType<typeof tagFormSchema>>;
export type TagFormOutput = z.output<ReturnType<typeof tagFormSchema>>;

export function tagFormValues(tag?: ScheduleTag): TagFormInput {
  return {
    name: tag?.name ?? "",
    colorKey: isScheduleColor(tag?.colorKey) ? tag.colorKey : "purple",
  };
}

export function tagCommand(values: TagFormOutput, tag?: ScheduleTag): ScheduleCommandInput {
  return tag
    ? { kind: "update_tag", tagId: tag.id, expectedRevision: tag.revision, ...values }
    : { kind: "create_tag", ...values };
}
