import { useLayoutEffect, useRef } from "react";
import { useScheduleWorkspace } from "../../schedule-workspace/schedule-workspace.context";
import { newActivityEditor } from "../todo-panel.utils";

/** Opens the creation form from a button, which takes the focus back when the form closes. */
export function useNewActivity() {
  const { editor, setEditor, visibleDates } = useScheduleWorkspace();
  const button = useRef<HTMLButtonElement>(null);
  const previous = useRef(editor);
  // Before paint: the dialog of the mobile panel would otherwise take the lost focus first.
  useLayoutEffect(() => {
    const closed = previous.current;
    previous.current = editor;
    if (editor || closed?.kind !== "activity" || !closed.fromPanel) return;
    // The focus may already be somewhere else, for example after a slow save.
    if (document.activeElement === document.body) button.current?.focus();
  }, [editor]);
  function open() {
    // The form of this button is already open: only the focus moves, and the typed values stay.
    if (editor?.kind === "activity" && editor.fromPanel) setEditor({ ...editor });
    else setEditor(newActivityEditor(visibleDates, new Date()));
  }
  return { button, open };
}
