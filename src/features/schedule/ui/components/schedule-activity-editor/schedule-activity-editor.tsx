"use client";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@fradelli/ui/input";
import { Button } from "@fradelli/ui/button";
import { Checkbox } from "@fradelli/ui/checkbox";
import type { ScheduleInputOf } from "../../../application/schedule-command";
import type { ScheduleActivity } from "../../../application/schedule-range";
import { DeleteActivityConfirm } from "../delete-activity-confirm/delete-activity-confirm";
import { MoveActivityConfirm } from "../move-activity-confirm/move-activity-confirm";
import { ScheduleClock } from "../schedule-clock/schedule-clock";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import type { ActivityEditor } from "../schedule-workspace/schedule-workspace.types";
import { TagPicker } from "../tag-picker/tag-picker";
import {
  activityDraft,
  createCommand,
  movesLinkedItems,
  updateCommand,
  type ActivityDraft,
} from "./schedule-activity-editor.draft";

export function ScheduleActivityEditor({
  editor,
  activity,
}: {
  editor: ActivityEditor;
  activity?: ScheduleActivity;
}) {
  const { pending, submit, setEditor, requestTraining } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const [draft, setDraft] = useState(() => activityDraft(editor, activity));
  const [move, setMove] = useState<ScheduleInputOf<"update_activity"> | null>(null);
  const [deleting, setDeleting] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  // The button also brings the focus back to a form that it already opened.
  useEffect(() => {
    if (editor.fromPanel) title.current?.focus();
  }, [editor]);
  const change = (fields: Partial<ActivityDraft>) => setDraft({ ...draft, ...fields });
  function save(event: FormEvent) {
    event.preventDefault();
    if (!activity) return submit(createCommand(draft));
    const command = updateCommand(draft, activity);
    if (movesLinkedItems(activity, command)) setMove(command);
    else submit(command);
  }
  /** The page ignores keys typed in a field, and the mobile panel would close as a whole. */
  function hideOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || activity || pending) return;
    const target = event.target as Element;
    // Open menus and the tag form keep their own keys.
    if (!event.currentTarget.contains(target)) return;
    const form = target.closest("form");
    if (form && form !== title.current?.form) return;
    event.preventDefault();
    event.stopPropagation();
    setEditor(null);
  }
  return (
    <div onKeyDown={hideOnEscape}>
      <TagPicker value={draft.tagId} onChange={(tagId) => change({ tagId })} />
      {!activity && requestTraining && draft.startDate === draft.endDate && (
        <Button
          type="button"
          variant="ghost"
          className="mb-3"
          onClick={() => {
            setEditor(null);
            requestTraining(draft.startDate, draft.startTime, draft.endTime);
          }}
        >
          {t("planWorkout")}
        </Button>
      )}
      <form className="flex flex-col gap-3" onSubmit={save}>
        <Input
          ref={title}
          aria-label={t("title")}
          placeholder={t("activityTitle")}
          required
          maxLength={200}
          value={draft.title}
          onChange={(event) => change({ title: event.target.value })}
        />
        <Input
          type="date"
          aria-label={t("startDate")}
          required
          value={draft.startDate}
          onChange={(event) => change({ startDate: event.target.value })}
        />
        <label className="flex items-center gap-2">
          <Checkbox checked={draft.untimed} onCheckedChange={(untimed) => change({ untimed })} />
          {t("withoutTime")}
        </label>
        {!draft.untimed && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <ScheduleClock
                label={t("startTime")}
                value={draft.startTime}
                onChange={(startTime) => change({ startTime })}
              />
              <ScheduleClock
                label={t("endTime")}
                value={draft.endTime}
                onChange={(endTime) => change({ endTime })}
              />
            </div>
            <Input
              type="date"
              aria-label={t("endDate")}
              required
              value={draft.endDate}
              onChange={(event) => change({ endDate: event.target.value })}
            />
          </>
        )}
        <div className="flex justify-end gap-2 border-b border-border pb-3">
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setEditor(null)}>
            {t("cancel")}
          </Button>
          {activity && (
            <Button
              type="button"
              variant="ghost"
              tone="danger"
              disabled={pending}
              onClick={() => setDeleting(true)}
            >
              {t("delete")}
            </Button>
          )}
          <Button type="submit" tone="general" disabled={pending}>
            {t(activity ? "save" : "add")}
          </Button>
        </div>
      </form>
      {activity && move && (
        <MoveActivityConfirm
          activity={activity}
          busy={pending}
          close={() => setMove(null)}
          confirm={(policy) => submit({ ...move, policy })}
        />
      )}
      {activity && deleting && (
        <DeleteActivityConfirm activity={activity} close={() => setDeleting(false)} />
      )}
    </div>
  );
}
