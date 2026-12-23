"use client";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { PanelRight, X } from "lucide-react";
import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { ReservationEditor } from "../reservation-editor/reservation-editor";
import { ScheduleActivityEditor } from "../schedule-activity-editor/schedule-activity-editor";
import { SchedulePanel } from "../schedule-panel/schedule-panel";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import type { ScheduleIndex } from "../schedule-workspace/schedule-workspace.index";
import type { ScheduleEditor } from "../schedule-workspace/schedule-workspace.types";
import { TodoPanel } from "../todo-panel/todo-panel";
import { TodoSchedulingEditor } from "../todo-scheduling-editor/todo-scheduling-editor";

export function ScheduleEditorPanel() {
  const workspace = useScheduleWorkspace();
  const { pending, setEditor, setPanelOpen } = workspace;
  // A saved item may leave the loaded dates, for example in another week. Without it there is
  // nothing to edit, and an empty form would create a second item.
  const editor = isEditorAvailable(workspace.editor, workspace.index) ? workspace.editor : null;
  const t = useTranslations("schedule");
  const close = () => {
    setEditor(null);
    setPanelOpen(false);
  };
  return (
    <SchedulePanel title={t(editor ? "activityPanel" : "tasks")} close={close}>
      <div className="mb-3 flex h-7 items-center justify-end">
        <ControlTooltip label={t("close")} shortcut="Ctrl+B">
          <Button
            className="shrink-0"
            type="button"
            variant="ghost"
            size="icon"
            disabled={pending}
            aria-label={t("close")}
            aria-keyshortcuts="Control+B"
            onClick={close}
          >
            <PanelRight className="max-md:hidden" aria-hidden="true" />
            <X className="md:hidden" aria-hidden="true" />
          </Button>
        </ControlTooltip>
      </div>
      {editor && <OpenEditor editor={editor} />}
      <div className={editor ? "mt-4 border-t border-border pt-3" : undefined}>
        <TodoPanel />
      </div>
    </SchedulePanel>
  );
}

function isEditorAvailable(editor: ScheduleEditor, index: ScheduleIndex) {
  if (editor?.kind === "reserve") return index.reservations.has(editor.id);
  if (editor?.kind === "activity" && editor.id) return index.activities.has(editor.id);
  return true;
}

function OpenEditor({ editor }: { editor: NonNullable<ScheduleEditor> }) {
  const { index } = useScheduleWorkspace();
  if (editor.kind === "todo")
    return <TodoSchedulingEditor key={editor.todo.id} todo={editor.todo} />;
  if (editor.kind === "reserve") {
    const reservation = index.reservations.get(editor.id);
    // A gesture may change the open task; the form restarts from the saved values.
    return reservation ? (
      <ReservationEditor key={reservation.revision} reservation={reservation} />
    ) : null;
  }
  const activity = editor.id ? index.activities.get(editor.id) : undefined;
  // A gesture may change the open activity; the form restarts from the saved values.
  const key = JSON.stringify([editor, activity?.revision]);
  return <ScheduleActivityEditor key={key} editor={editor} activity={activity} />;
}
