import { createContext, useContext } from "react";
import type { useSchedulePanelState } from "./hooks/use-schedule-panel";
import type { useScheduleWorkspaceData } from "./hooks/use-schedule-workspace-data";

type Data = ReturnType<typeof useScheduleWorkspaceData>;
type Panel = ReturnType<typeof useSchedulePanelState>;
export const DataContext = createContext<Data | null>(null);
export const PanelContext = createContext<Panel | null>(null);
export const EditorActionContext = createContext<Panel["setEditor"] | null>(null);

function required<Value>(value: Value | null): Value {
  if (value === null) throw new Error("ScheduleWorkspace is required");
  return value;
}
export const useScheduleData = () => required(useContext(DataContext));
export const useSchedulePanel = () => required(useContext(PanelContext));
export const useScheduleEditorAction = () => required(useContext(EditorActionContext));
export const useScheduleWorkspace = () => ({ ...useScheduleData(), ...useSchedulePanel() });
