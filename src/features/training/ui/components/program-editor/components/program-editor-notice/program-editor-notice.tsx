"use client";

import { Alert, AlertDescription } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";

import { ActionMessage } from "@/components/shared/action-message/action-message";
import { programEditorStyles } from "../../program-editor.styles";
import type { ProgramEditorNoticeProps } from "./program-editor-notice.types";

/** What the last save did, or a decision about changes kept in the browser. */
export function ProgramEditorNotice({
  notice,
  onRestore,
  onDiscard,
  onReview,
}: ProgramEditorNoticeProps) {
  const t = useTranslations("programEditor");
  if (!notice) return null;
  if (notice.kind === "draft")
    return (
      <Alert role="status">
        <AlertDescription className={programEditorStyles.alert}>
          <span>{notice.stale ? t("draftStale") : t("draftFound")}</span>
          <Button type="button" tone="general" size="sm" onClick={onRestore}>
            {t("restoreDraft")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onDiscard}>
            {t("discardDraft")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (notice.kind === "conflict")
    return (
      <Alert role="alert">
        <AlertDescription className={programEditorStyles.alert}>
          <span>{t("conflict")}</span>
          <Button type="button" size="sm" variant="outline" onClick={onReview}>
            {t("reviewNewVersion")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (notice.kind === "saved") return <ActionMessage tone="success">{t("saved")}</ActionMessage>;
  return (
    <ActionMessage tone="error">
      {notice.kind === "invalid"
        ? t("invalid", { count: notice.count })
        : notice.kind === "locked"
          ? t("activePlanLocked")
          : t("saveError")}
    </ActionMessage>
  );
}
