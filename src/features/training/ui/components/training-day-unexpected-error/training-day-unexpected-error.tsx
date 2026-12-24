"use client";
import { useContext } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";

import { RouteError } from "@/components/shared/route-error/route-error";
import { TrainingWorkoutOverlayContext } from "../training-workout-overlay/training-workout-overlay.context";
import type { TrainingDayUnexpectedErrorProps } from "./training-day-unexpected-error.types";

export function TrainingDayUnexpectedError({ reset }: TrainingDayUnexpectedErrorProps) {
  const t = useTranslations("training");
  const closeOverlay = useContext(TrainingWorkoutOverlayContext);

  return (
    <RouteError
      titleId="training-unexpected-error-title"
      title={t("loadFailed")}
      description={t("unexpectedError")}
      onRetry={reset}
      actions={
        closeOverlay ? (
          <Button type="button" variant="ghost" onClick={closeOverlay}>
            {t("backToPreviousPage")}
          </Button>
        ) : null
      }
    />
  );
}
