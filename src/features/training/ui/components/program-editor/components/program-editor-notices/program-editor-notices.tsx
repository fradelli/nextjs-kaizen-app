"use client";

import { Alert, AlertDescription } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { programEditorStyles } from "../../program-editor.styles";
import { ProgramEditorNotice } from "../program-editor-notice/program-editor-notice";
import type { ProgramEditorNoticesProps } from "./program-editor-notices.types";

/** Why the working copy cannot change, and what happened to it last. */
export function ProgramEditorNotices({ program, hideResume = false }: ProgramEditorNoticesProps) {
  const t = useTranslations("programEditor");
  return (
    <>
      {program.locked ? (
        <Alert role="status">
          <AlertDescription className={programEditorStyles.alert}>
            <span>{t("runLocked")}</span>
            {program.resumeHref && !hideResume ? (
              <Button tone="start" size="sm" asChild>
                <Link href={program.resumeHref}>{t("resume")}</Link>
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      <ProgramEditorNotice
        notice={program.notice}
        onRestore={program.restoreDraft}
        onDiscard={program.discardDraft}
        onReview={() => {
          // Keeps the draft so the person can restore it over the new revision.
          window.location.reload();
        }}
      />
    </>
  );
}
