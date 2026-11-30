"use client";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { PanelRight, ListTodo } from "lucide-react";
import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { useSchedulePanel } from "../schedule-workspace/schedule-workspace.context";

/** Opens the panel; an open panel has its own button to close it. */
export function ScheduleControls() {
  const { panelOpen, setPanelOpen } = useSchedulePanel();
  const t = useTranslations("schedule");
  if (panelOpen) return null;
  return (
    <ControlTooltip label={t("tasks")} shortcut="Ctrl+B">
      <Button
        variant="ghost"
        tone="neutral"
        size="icon"
        aria-label={t("tasks")}
        aria-keyshortcuts="Control+B"
        onClick={() => setPanelOpen(true)}
      >
        <PanelRight className="max-md:hidden" aria-hidden="true" />
        <ListTodo className="md:hidden" aria-hidden="true" />
      </Button>
    </ControlTooltip>
  );
}
