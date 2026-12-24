"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { Button } from "@fradelli/ui/button";
import { Input } from "@fradelli/ui/input";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import type { TodoItem } from "../../../application/todo-list-page";
import { ScheduleSelect } from "../schedule-select/schedule-select";
import { ScheduleClock } from "../schedule-clock/schedule-clock";
import { isTimed, isUnchanged, validateIntent, type ScheduleIntent } from "../../schedule-intent";
import { intentCommand } from "../../schedule-intent-command";
import { defaultTaskMinutes } from "../../../domain/reservation-preview";
import { useIntervalText } from "../../hooks/use-interval-text";
import { toInstant } from "../../schedule-format";
import { instantMinute } from "../../schedule-minutes";

export function TodoSchedulingEditor({ todo: original }: { todo: TodoItem }) {
  const workspace = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const todo = workspace.changedTodos.get(original.id) ?? original;
  const intervalText = useIntervalText();
  const [action, setAction] = useState<"reserve" | "group">("reserve");
  const [date, setDate] = useState(workspace.date);
  const [time, setTime] = useState("09:00");
  const [blockId, setBlockId] = useState("new");
  const [groupId, setGroupId] = useState(todo.listId);
  const blocks = workspace.range.activities.filter(isTimed).filter((row) => !row.parentActivityId);
  // An empty date is invalid, and the field remains editable.
  const start = date ? instantMinute(toInstant(date, time)) : NaN;
  const intent: ScheduleIntent =
    action === "group"
      ? { kind: "group", todo, listId: groupId }
      : validateIntent(
          {
            kind: "reserve",
            todo,
            parent: blocks.find((row) => row.id === blockId),
            newBlockTitle: "",
            start,
            end: start + (todo.estimatedMinutes ?? defaultTaskMinutes),
          },
          workspace.range,
        );
  const error = intent.kind === "group" ? undefined : intent.error;
  const unavailable = !!error || isUnchanged(intent);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (unavailable || intent.kind === "create") return;
        const result = await workspace.saveMutation(intentCommand(intent));
        if (result) workspace.setEditor(null);
      }}
    >
      <p className="font-medium">{todo.title}</p>
      <ScheduleSelect
        label={t("todoAction")}
        value={action}
        onChange={setAction}
        disabled={workspace.pending}
        items={[
          { value: "reserve", label: t("schedule") },
          { value: "group", label: t("moveGroup") },
        ]}
      />
      {action === "group" ? (
        <ScheduleSelect
          label={t("groupName")}
          value={groupId}
          onChange={setGroupId}
          disabled={workspace.pending}
          items={workspace.lists.items.map((row) => ({ value: row.id, label: row.name }))}
        />
      ) : (
        <>
          <Input
            aria-label={t("startDate")}
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
            disabled={workspace.pending}
          />
          <ScheduleClock label={t("startTime")} value={time} onChange={setTime} />
          <ScheduleSelect
            label={t("block")}
            value={blockId}
            onChange={setBlockId}
            disabled={workspace.pending}
            items={[
              { value: "new", label: t("newBlock") },
              ...blocks.map((row) => ({ value: row.id, label: row.title })),
            ]}
          />
          {intent.kind === "reserve" && !error && <p>{intervalText(intent)}</p>}
        </>
      )}
      {error && <ActionMessage tone="error">{t(`errors.${error}`)}</ActionMessage>}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={workspace.pending}
          onClick={() => workspace.setEditor(null)}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={workspace.pending || unavailable}>
          {t(workspace.pending ? "saving" : "save")}
        </Button>
      </div>
    </form>
  );
}
