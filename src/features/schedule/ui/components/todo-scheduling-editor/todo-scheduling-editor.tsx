"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { Input } from "@fradelli/ui/input";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace";
import type { ScheduleTodo } from "../schedule-workspace/schedule-workspace.types";
import { ScheduleSelect } from "../schedule-select/schedule-select";
import { ScheduleClock } from "../schedule-clock/schedule-clock";
import {
  instantMinute,
  intentCommand,
  isUnchanged,
  minuteInstant,
  validateIntent,
} from "../schedule-interactions/schedule-interactions.utils";
import type { ScheduleIntent } from "../schedule-interactions/schedule-interactions.types";
import { localParts, toInstant } from "../../schedule-format";

export function TodoSchedulingEditor({ todo: original }: { todo: ScheduleTodo }) {
  const s = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const todo = s.todoChanges.get(original.id) ?? original;
  const [action, setAction] = useState("reserve"),
    [date, setDate] = useState(s.date),
    [time, setTime] = useState("09:00"),
    [parent, setParent] = useState("new"),
    [group, setGroup] = useState(todo.listId);
  const parentActivity = s.activitiesById.get(parent);
  let start = NaN;
  try {
    start = instantMinute(toInstant(date, time));
  } catch {
    /* Empty date fields remain editable. */
  }
  const intent: ScheduleIntent = validateIntent(
    action === "group"
      ? { kind: "group", todo, listId: group, start: 0, end: 15 }
      : {
          kind: "reserve",
          todo,
          parent: parentActivity,
          start,
          end: start + (todo.estimatedMinutes ?? 30),
        },
    s.range,
  );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (intent.error || isUnchanged(intent)) return;
        const result = await s.saveMutation(intentCommand(intent, "keep"));
        if (result) s.setEditor(null);
      }}
    >
      <p className="font-medium">{todo.title}</p>
      <ScheduleSelect
        label={t("todoAction")}
        value={action}
        onChange={setAction}
        disabled={s.pending}
        items={[
          { value: "reserve", label: t("schedule") },
          { value: "group", label: t("moveGroup") },
        ]}
      />
      {action === "group" ? (
        <ScheduleSelect
          label={t("groupName")}
          value={group}
          onChange={setGroup}
          disabled={s.pending}
          items={s.lists.items.map((row) => ({ value: row.id, label: row.name }))}
        />
      ) : (
        <>
          <Input
            aria-label={t("startDate")}
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
            disabled={s.pending}
          />
          <ScheduleClock label={t("startTime")} value={time} onChange={setTime} />
          <ScheduleSelect
            label={t("block")}
            value={parent}
            onChange={setParent}
            disabled={s.pending}
            items={[
              { value: "new", label: t("newBlock") },
              ...s.range.activities
                .filter((row) => row.startsAt && row.endsAt && !row.parentActivityId)
                .map((row) => ({ value: row.id, label: row.title })),
            ]}
          />
          {!intent.error && (
            <p>
              {t("dragInterval", {
                start: `${date} ${time}`,
                end: `${localParts(minuteInstant(intent.end)).date} ${localParts(minuteInstant(intent.end)).time}`,
              })}
            </p>
          )}
        </>
      )}
      {intent.error && <p role="alert">{t(`errors.${intent.error}`)}</p>}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={s.pending}
          onClick={() => s.setEditor(null)}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={s.pending || !!intent.error || isUnchanged(intent)}>
          {t(s.pending ? "saving" : "save")}
        </Button>
      </div>
    </form>
  );
}
