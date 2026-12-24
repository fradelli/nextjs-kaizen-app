"use client";

import { useTranslations } from "next-intl";

import { RouteError } from "@/components/shared/route-error/route-error";
import type { NutritionDayErrorProps } from "./nutrition-day-error.types";

/** The day could not be read; no partial day is shown. */
export function NutritionDayError({ reset }: NutritionDayErrorProps) {
  const t = useTranslations("nutrition");
  return (
    <RouteError
      titleId="nutrition-day-error-title"
      title={t("errorTitle")}
      description={t("errorDescription")}
      onRetry={reset}
    />
  );
}
