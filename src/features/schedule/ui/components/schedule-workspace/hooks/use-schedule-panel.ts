import { useCallback, useState } from "react";
import type { ScheduleEditor } from "../schedule-workspace.types";
import { usePanelShortcuts } from "./use-panel-shortcuts";

export function useSchedulePanelState() {
  const [todoDraft, setTodoDraft] = useState<{ listId: string | null } | null>(null);
  const [groupDraft, setGroupDraft] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [editor, openEditor] = useState<ScheduleEditor>(null);
  // Stable: it is a context of its own, so that the calendar does not draw again.
  const setEditor = useCallback((next: ScheduleEditor) => {
    openEditor(next);
    if (next) setPanelOpen(true);
  }, []);
  usePanelShortcuts({
    toggle: () => setPanelOpen((open) => !open),
    open: () => setPanelOpen(true),
    closeEditor: () => setEditor(null),
    createTodo: () => {
      setPanelOpen(true);
      setTodoDraft((draft) => draft ?? { listId: null });
    },
    createGroup: () => {
      setPanelOpen(true);
      setGroupDraft(true);
    },
  });
  return {
    todoDraft,
    setTodoDraft,
    groupDraft,
    setGroupDraft,
    panelOpen,
    setPanelOpen,
    editor,
    setEditor,
  };
}
