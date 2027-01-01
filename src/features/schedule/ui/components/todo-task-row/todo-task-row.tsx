"use client";
import { useDraggable } from "@dnd-kit/react";
import { dragItemClassName } from "@fradelli/ui/drag-and-drop";
import { useHeld } from "@/lib/drag/use-held";
import { useScheduleInteraction } from "../schedule-interactions/schedule-interactions.context";
import { useState } from "react";
import { InlineName } from "../inline-name/inline-name";
import { Button } from "@fradelli/ui/button";
import { Checkbox } from "@fradelli/ui/checkbox";
import { useTranslations } from "next-intl";
import type { TodoItem } from "../../../application/todo-list-page";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import styles from "./todo-task-row.module.css";

export function TodoTaskRow({ todo }: { todo: TodoItem }) {
  const [editing, setEditing] = useState(false);
  const workspace = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const gesture = useScheduleInteraction();
  const { ref, handleRef, isDragSource } = useDraggable({
    id: `todo:${todo.id}`,
    type: "task",
    disabled: editing || workspace.pending,
    data: { todo },
  });
  const held = useHeld(isDragSource);
  return (
    <div
      data-held={held}
      // Without its handle, dnd-kit would expose the whole row, and its inline editor, as a disabled button.
      ref={editing ? undefined : ref}
      className={`${styles.row} ${editing ? "" : dragItemClassName} relative flex min-h-7 w-full min-w-0 items-center rounded-sm data-[held=pointer]:-my-px data-[held=pointer]:border`}
    >
      {editing ? (
        <div className="flex w-full items-center gap-2 pl-6">
          <InlineName
            label={t("todoName")}
            initialName={todo.title}
            save={(title) =>
              workspace.saveMutation({
                kind: "update_todo",
                todoId: todo.id,
                expectedRevision: todo.revision,
                title,
                estimatedMinutes: todo.estimatedMinutes,
              })
            }
            done={() => setEditing(false)}
          />
        </div>
      ) : (
        <Button
          ref={handleRef}
          variant="ghost"
          className="h-7 w-full min-w-0 justify-start rounded-sm pl-6 pr-1 text-xs font-normal hover:bg-transparent dark:hover:bg-transparent"
          onClick={() => {
            if (!gesture?.suppressesClick()) setEditing(true);
          }}
        >
          <span
            className={
              todo.completedAt ? "truncate line-through text-muted-foreground" : "truncate"
            }
          >
            {todo.title}
          </span>
        </Button>
      )}
      <Button
        variant="ghost"
        data-no-drag
        disabled={workspace.pending}
        className={editing ? "shrink-0" : "sr-only focus:not-sr-only"}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => {
          setEditing(false);
          workspace.setEditor({ kind: "todo", todo });
        }}
      >
        {t("organizeTodo")}
      </Button>
      <Checkbox
        className="absolute left-1 z-10 size-3.5 cursor-default border-muted-foreground"
        checked={todo.completedAt !== null}
        disabled={workspace.pending}
        aria-label={t("completeNamed", { name: todo.title })}
        onCheckedChange={(completed) =>
          workspace.submit(
            { kind: "complete", todoId: todo.id, expectedRevision: todo.revision, completed },
            false,
          )
        }
      />
    </div>
  );
}
