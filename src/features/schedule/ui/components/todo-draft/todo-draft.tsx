"use client";
import { useTranslations } from "next-intl";
import { InlineName } from "../inline-name/inline-name";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";

/** New task. Without a list it goes to the Inbox, which the first task creates. */
export function TodoDraft({ listId }: { listId: string | null }) {
  const { saveMutation, setTodoDraft } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  return (
    <InlineName
      label={t("todoName")}
      initialName={t("defaultTodoName")}
      isNew
      save={(title) => saveMutation({ kind: "create_todo", listId, title, estimatedMinutes: null })}
      done={() => setTodoDraft(null)}
    />
  );
}
