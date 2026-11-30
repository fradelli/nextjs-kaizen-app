import { useEffect, useEffectEvent } from "react";
import { isPageShortcut } from "@/lib/keyboard/page-shortcut";

type PanelActions = Record<
  "toggle" | "open" | "closeEditor" | "createTodo" | "createGroup",
  () => void
>;

export function usePanelShortcuts(actions: PanelActions) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isPageShortcut(event)) return;
    if (event.key === "Escape") return actions.closeEditor();
    const action = controlAction(event);
    if (!action) return;
    event.preventDefault();
    actions[action]();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}

function controlAction(event: KeyboardEvent): keyof PanelActions | null {
  if (!event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === "Enter") return event.shiftKey ? "createGroup" : "createTodo";
  if (event.code === "Slash") return "open";
  return event.key.toLowerCase() === "b" && !event.shiftKey ? "toggle" : null;
}
