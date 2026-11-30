"use client";
import { useTranslations } from "next-intl";
import { InlineName } from "../inline-name/inline-name";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import styles from "../todo-group/todo-group.module.css";

/** New group. */
export function TodoGroupDraft() {
  const { saveMutation, setGroupDraft } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  return (
    <div className={styles.group}>
      <div className={styles.heading}>
        <InlineName
          label={t("groupName")}
          initialName={t("defaultGroupName")}
          isNew
          save={(name) => saveMutation({ kind: "create_list", name, colorKey: null })}
          done={() => setGroupDraft(false)}
        />
      </div>
    </div>
  );
}
