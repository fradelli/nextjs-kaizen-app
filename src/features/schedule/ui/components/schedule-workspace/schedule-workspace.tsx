"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Toaster } from "@fradelli/ui/toast";
import { ScheduleEditorPanel } from "../schedule-editor-panel/schedule-editor-panel";
import { ScheduleInteractions } from "../schedule-interactions/schedule-interactions";
import { useSchedulePanelState } from "./hooks/use-schedule-panel";
import { useScheduleWorkspaceData } from "./hooks/use-schedule-workspace-data";
import {
  DataContext,
  EditorActionContext,
  PanelContext,
  useScheduleEditorAction,
  useSchedulePanel,
} from "./schedule-workspace.context";
import type { ScheduleWorkspaceProps } from "./schedule-workspace.types";

export function ScheduleWorkspace(props: ScheduleWorkspaceProps) {
  return (
    <PanelProvider>
      <DataProvider {...props}>
        <ScheduleInteractions>
          {props.children}
          <OpenPanel />
        </ScheduleInteractions>
      </DataProvider>
    </PanelProvider>
  );
}

/** Opening and closing the panel does not draw the calendar again: its children keep their identity. */
function PanelProvider({ children }: { children: ReactNode }) {
  const panel = useSchedulePanelState();
  const t = useTranslations("schedule");
  return (
    <PanelContext.Provider value={panel}>
      <EditorActionContext.Provider value={panel.setEditor}>
        {children}
        <Toaster closeLabel={t("close")} />
      </EditorActionContext.Provider>
    </PanelContext.Provider>
  );
}

function DataProvider(props: ScheduleWorkspaceProps) {
  const setEditor = useScheduleEditorAction();
  const data = useScheduleWorkspaceData(props, () => setEditor(null));
  return <DataContext.Provider value={data}>{props.children}</DataContext.Provider>;
}

function OpenPanel() {
  return useSchedulePanel().panelOpen && <ScheduleEditorPanel />;
}
