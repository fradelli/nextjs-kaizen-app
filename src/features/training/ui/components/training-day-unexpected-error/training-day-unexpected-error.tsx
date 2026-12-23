"use client";
import { useContext } from "react";
import { useTranslations } from "next-intl";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";

import { TrainingWorkoutOverlayContext } from "../training-workout-overlay/training-workout-overlay.context";
import { trainingDayUnexpectedErrorStyles } from "./training-day-unexpected-error.styles";
import type { TrainingDayUnexpectedErrorProps } from "./training-day-unexpected-error.types";

export function TrainingDayUnexpectedError({ reset }: TrainingDayUnexpectedErrorProps) {
  const t = useTranslations("training");
  const closeOverlay = useContext(TrainingWorkoutOverlayContext);

  return (
    <section
      className={trainingDayUnexpectedErrorStyles.root}
      aria-labelledby="training-unexpected-error-title"
    >
      <Alert variant="destructive">
        <AlertTitle
          id="training-unexpected-error-title"
          className={trainingDayUnexpectedErrorStyles.title}
        >
          {t("loadFailed")}
        </AlertTitle>
        <AlertDescription>{t("unexpectedError")}</AlertDescription>
        <AlertAction className={trainingDayUnexpectedErrorStyles.actions}>
          <Button type="button" onClick={reset}>
            {t("retry")}
          </Button>
          {closeOverlay ? (
            <Button type="button" variant="ghost" onClick={closeOverlay}>
              {t("backToPreviousPage")}
            </Button>
          ) : null}
        </AlertAction>
      </Alert>
    </section>
  );
}
