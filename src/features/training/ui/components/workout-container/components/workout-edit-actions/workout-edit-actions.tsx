"use client";

import { Button } from "@fradelli/ui/button";
import { PendingButton } from "@fradelli/ui/pending-button";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import type { WorkoutEditActionsProps } from "./workout-edit-actions.types";

/** The way in and out of the edit of a workout: edit, or save and cancel. */
export function WorkoutEditActions({
  edit,
  pending = false,
  disabled = false,
  finish,
  menu = null,
}: WorkoutEditActionsProps) {
  const t = useTranslations("workoutRun");
  const editing = edit?.editing ?? false;
  const saveRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);
  const trigger = menu?.triggerRef;
  useEffect(() => {
    if (wasEditing.current === editing) return;
    wasEditing.current = editing;
    // The menu leaves while the workout is edited, and the focus follows the edit.
    if (trigger) (editing ? saveRef : trigger).current?.focus({ preventScroll: true });
  }, [editing, trigger]);
  return (
    <>
      {editing ? null : finish}
      {/* One button for both, so the keyboard focus stays on it. */}
      {edit && (editing || !menu) ? (
        <ControlTooltip label={t(editing ? "save" : "edit")}>
          <PendingButton
            ref={saveRef}
            type="button"
            variant={editing ? "default" : "ghost"}
            size={editing ? "default" : "icon"}
            aria-label={editing ? undefined : t("edit")}
            pending={pending}
            pendingLabel={t("saving")}
            disabled={disabled}
            onClick={editing ? edit.save : edit.start}
          >
            {editing ? t("save") : <Pencil aria-hidden />}
          </PendingButton>
        </ControlTooltip>
      ) : null}
      {edit && editing ? (
        <Button type="button" variant="outline" disabled={pending} onClick={edit.close}>
          {t("cancel")}
        </Button>
      ) : menu ? (
        <MoreActionsMenu
          label={menu.label}
          triggerRef={menu.triggerRef}
          items={[
            ...(edit
              ? [
                  {
                    key: "edit",
                    label: t("edit"),
                    icon: <Pencil aria-hidden />,
                    disabled,
                    onSelect: edit.start,
                  },
                ]
              : []),
            {
              key: "discard",
              label: t("discard"),
              icon: <Trash2 aria-hidden />,
              destructive: true,
              onSelect: menu.onDiscard,
            },
          ]}
        />
      ) : null}
    </>
  );
}
