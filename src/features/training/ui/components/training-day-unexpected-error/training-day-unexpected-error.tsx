"use client";
import { useTranslations } from "next-intl";

import { RouteError } from "@/components/shared/route-error/route-error";
import type { TrainingDayUnexpectedErrorProps } from "./training-day-unexpected-error.types";

export function TrainingDayUnexpectedError({ reset }: TrainingDayUnexpectedErrorProps) {
  const t = useTranslations("training");

  return (
    <RouteError
      titleId="training-unexpected-error-title"
      title={t("loadFailed")}
      description={t("unexpectedError")}
      onRetry={reset}
    />
  );
}
