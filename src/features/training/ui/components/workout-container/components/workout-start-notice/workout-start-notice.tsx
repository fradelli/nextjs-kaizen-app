"use client";

import { Alert, AlertDescription } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { programEditorStyles } from "@/features/training/ui/components/program-editor/program-editor.styles";
import type { WorkoutStartNoticeProps } from "./workout-start-notice.types";

/** Why the workout is only on this device, and the choice when the server refused it. */
export function WorkoutStartNotice({ issue, onRetry, onDiscard }: WorkoutStartNoticeProps) {
  const t = useTranslations("workoutRun");
  const tEditor = useTranslations("programEditor");
  if (issue.kind === "unreachable")
    return (
      <Alert role="status">
        <AlertDescription>{t("startUnreachable")}</AlertDescription>
      </Alert>
    );
  return (
    <Alert role="alert">
      <AlertDescription className={programEditorStyles.alert}>
        <span>
          {issue.kind === "locked"
            ? t("startLocked")
            : issue.kind === "changed"
              ? t("startChanged")
              : issue.kind === "replaced"
                ? t("startReplaces")
                : `${issue.message} ${t("startKept")}`}
        </span>
        {issue.kind === "locked" ? (
          <Button tone="start" size="sm" asChild>
            <Link href={issue.resumeHref}>{tEditor("resume")}</Link>
          </Button>
        ) : (
          <Button
            type="button"
            tone="start"
            size="sm"
            onClick={() => onRetry(issue.kind === "changed")}
          >
            {t(issue.kind === "changed" ? "startUseProgram" : "startRetry")}
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onDiscard}>
          {t("discard")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
