"use client";
import type { ReactNode, Ref } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { CalendarPlus, Plus, FolderPlus } from "lucide-react";
import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import { TodoDraft } from "../todo-draft/todo-draft";
import { TodoGroup } from "../todo-group/todo-group";
import { TodoGroupDraft } from "../todo-group-draft/todo-group-draft";
import { useNewActivity } from "./hooks/use-new-activity";
import styles from "../todo-group/todo-group.module.css";

export function TodoPanel() {
  const { lists, loadMoreLists, todoDraft, setTodoDraft, groupDraft, setGroupDraft } =
    useScheduleWorkspace();
  const { button, open } = useNewActivity();
  const t = useTranslations("schedule");
  const createsInbox =
    todoDraft?.listId === null && !lists.items.some((list) => list.systemKey === "inbox");
  return (
    <section aria-label={t("tasks")}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium">{t("tasks")}</span>
        <div className="flex items-center gap-1">
          <PanelAction ref={button} label={t("newActivity")} onClick={open}>
            <CalendarPlus className="size-3" />
          </PanelAction>
          <PanelAction
            label={t("newTodo")}
            shortcut="Ctrl+Enter"
            onClick={() => setTodoDraft((draft) => draft ?? { listId: null })}
          >
            <Plus className="size-3" />
          </PanelAction>
          <PanelAction
            label={t("newList")}
            shortcut="Ctrl+Shift+Enter"
            disabled={groupDraft}
            onClick={() => setGroupDraft(true)}
          >
            <FolderPlus className="size-3" />
          </PanelAction>
        </div>
      </div>
      {createsInbox && (
        <div className={styles.group}>
          <div className={styles.heading}>
            <span className="flex h-7 items-center pl-1 text-xs">{t("inbox")}</span>
          </div>
          <div className="py-1">
            <TodoDraft listId={null} />
          </div>
        </div>
      )}
      {lists.items.map((list) => (
        <TodoGroup key={list.id} list={list} />
      ))}
      {groupDraft && <TodoGroupDraft />}
      {lists.nextCursor && (
        <Button variant="ghost" onClick={loadMoreLists}>
          {t("more")}
        </Button>
      )}
    </section>
  );
}

function PanelAction({
  ref,
  label,
  shortcut,
  disabled = false,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <ControlTooltip label={label} shortcut={shortcut}>
      <Button
        ref={ref}
        size="icon"
        variant="ghost"
        className="size-6"
        aria-label={label}
        aria-keyshortcuts={shortcut?.replace("Ctrl", "Control")}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </Button>
    </ControlTooltip>
  );
}
