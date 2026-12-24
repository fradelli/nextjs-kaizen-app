"use client";
import { useLocale, useTranslations } from "next-intl";

import { ActionMessage } from "@/components/shared/action-message/action-message";
import { localizeTrainingFeedback } from "@/features/training/ui/localize-training-feedback";
import type { TrainingActionFeedbackProps } from "./training-action-feedback.types";

export function TrainingActionFeedback({ state, pending }: TrainingActionFeedbackProps) {
  const t = useTranslations("training");
  const feedback = useTranslations("feedback");
  const locale = useLocale();

  if (pending) return <ActionMessage tone="neutral">{t("saving")}</ActionMessage>;
  if (state.status === "idle") return null;
  if (state.status === "saved") {
    return <ActionMessage tone="success">{t("saved")}</ActionMessage>;
  }
  return (
    <ActionMessage tone="error">
      {localizeTrainingFeedback(state.message, locale, feedback, [
        t("saveUnconfirmed"),
        t("saveUnconfirmedPreserved"),
        t("restoredSessionUnavailable"),
        t("localSessionBlocksReschedule"),
        t("draftCheckFailed"),
      ])}
    </ActionMessage>
  );
}
