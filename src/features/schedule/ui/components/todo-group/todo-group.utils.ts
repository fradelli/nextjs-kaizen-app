import type { CSSProperties } from "react";
import type { TodoList } from "../../../application/todo-list-page";
import { solidColor } from "../../schedule-color";

export function groupColor({ colorKey }: TodoList) {
  return colorKey ? ({ "--todo-group-color": solidColor(colorKey) } as CSSProperties) : undefined;
}

/** The Inbox is translated until the user renames it. */
export function groupName({ systemKey, name }: TodoList, inbox: string) {
  return systemKey === "inbox" && name === "Inbox" ? inbox : name;
}
