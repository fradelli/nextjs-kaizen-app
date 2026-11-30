"use client";
import { useTranslations } from "next-intl";
import type { TodoList } from "../../../application/todo-list-page";
import { ScheduleConfirm } from "../schedule-confirm/schedule-confirm";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";

export function DeleteTodoGroup({ list, close }: { list: TodoList; close: () => void }) {
  const { pending, saveMutation } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  return (
    <ScheduleConfirm
      title={t("deleteTitle", { name: list.name })}
      description={t("deleteGroupDescription")}
      action={t("delete")}
      danger
      policyLabel={t("tasks")}
      policies={[
        { value: "keep", label: t("keepTasks") },
        { value: "remove", label: t("deleteTasks") },
      ]}
      busy={pending}
      close={close}
      confirm={async (policy) => {
        const saved = await saveMutation({
          kind: "delete_list",
          listId: list.id,
          expectedRevision: list.revision,
          policy,
        });
        if (saved) close();
      }}
    />
  );
}
