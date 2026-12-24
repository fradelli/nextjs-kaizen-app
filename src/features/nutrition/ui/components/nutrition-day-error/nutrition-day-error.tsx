"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";

import { PageLayout } from "@/components/shared/page-layout/page-layout";
import type { NutritionDayErrorProps } from "./nutrition-day-error.types";

/** The day could not be read; no partial day is shown. */
export function NutritionDayError({ reset }: NutritionDayErrorProps) {
  const t = useTranslations("nutrition");
  return (
    <PageLayout aria-labelledby="nutrition-day-error-title">
      <Alert variant="destructive">
        <AlertTitle role="heading" aria-level={1} id="nutrition-day-error-title">
          {t("errorTitle")}
        </AlertTitle>
        <AlertDescription>{t("errorDescription")}</AlertDescription>
        <AlertAction>
          <Button type="button" onClick={reset}>
            {t("retry")}
          </Button>
        </AlertAction>
      </Alert>
    </PageLayout>
  );
}
