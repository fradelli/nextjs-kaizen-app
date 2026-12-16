"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@fradelli/ui/collapsible";
import { ContextMenu, ContextMenuTrigger } from "@fradelli/ui/context-menu";
import { ChevronRight, Plus } from "lucide-react";
import type { TodoList } from "../../../application/todo-list-page";
import { isScheduleColor } from "../../../domain/schedule-colors";
import { DeleteTodoGroup } from "../delete-todo-group/delete-todo-group";
import { InlineName } from "../inline-name/inline-name";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import { TodoDraft } from "../todo-draft/todo-draft";
import { TodoTaskRow } from "../todo-task-row/todo-task-row";
import { TodoGroupMenu } from "./components/todo-group-menu/todo-group-menu";
import { groupColor, groupName } from "./todo-group.utils";
import styles from "./todo-group.module.css";

export function TodoGroup({ list }: { list: TodoList }) {
  const { tasksOf, loadTasks, saveMutation, todoDraft, setTodoDraft } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const tasks = tasksOf(list.id);
  const [open, setOpen] = useState(tasks.loaded || tasks.items.length > 0);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const name = groupName(list, t("inbox"));
  const receivesDraft =
    todoDraft !== null &&
    (todoDraft.listId === null ? list.systemKey === "inbox" : todoDraft.listId === list.id);
  const expanded = open || receivesDraft;
  const needsTasks = expanded && !tasks.loaded;
  const load = useEffectEvent(() => void loadTasks(list.id));
  useEffect(() => {
    if (needsTasks) load();
  }, [needsTasks]);
  return (
    <>
      <Collapsible
        data-schedule-group={list.id}
        open={expanded}
        onOpenChange={setOpen}
        className={styles.group}
        style={groupColor(list)}
      >
        <ContextMenu>
          <ContextMenuTrigger render={<div className={styles.heading} />}>
            {renaming ? (
              <InlineName
                ref={nameInput}
                label={t("groupName")}
                initialName={name}
                save={(next) =>
                  saveMutation({
                    kind: "update_list",
                    listId: list.id,
                    expectedRevision: list.revision,
                    name: next,
                    colorKey: isScheduleColor(list.colorKey) ? list.colorKey : null,
                  })
                }
                done={() => setRenaming(false)}
              />
            ) : (
              <>
                <CollapsibleTrigger
                  aria-label={name}
                  className="relative flex h-7 w-full min-w-0 items-center gap-1 rounded-sm pl-1 pr-12 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="min-w-0 truncate">{name}</span>
                  {/* Same size as the group name, so the count sits on its line. */}
                  <span className="text-xs text-muted-foreground">{list.incompleteCount}</span>
                  <ChevronRight
                    aria-hidden="true"
                    className={`absolute right-1 size-3 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`}
                  />
                </CollapsibleTrigger>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-5 size-6"
                  aria-label={t("addTodoToGroup", { name })}
                  onClick={() => {
                    setOpen(true);
                    setTodoDraft((draft) => draft ?? { listId: list.id });
                  }}
                >
                  <Plus className="size-3" />
                </Button>
              </>
            )}
          </ContextMenuTrigger>
          <TodoGroupMenu
            list={list}
            onRename={() => setRenaming(true)}
            onDelete={() => setDeleting(true)}
            finalFocus={() => nameInput.current ?? !deleting}
          />
        </ContextMenu>
        <CollapsibleContent>
          <div className="flex flex-col gap-1 py-1 empty:hidden">
            {tasks.items.map((todo) => (
              <TodoTaskRow key={todo.id} todo={todo} />
            ))}
            {receivesDraft && <TodoDraft listId={todoDraft.listId} />}
            {tasks.nextCursor && (
              <Button variant="ghost" onClick={() => loadTasks(list.id, tasks.nextCursor)}>
                {t("more")}
              </Button>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
      {deleting && <DeleteTodoGroup list={list} close={() => setDeleting(false)} />}
    </>
  );
}
