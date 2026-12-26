import { Button } from "@fradelli/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { DateStepLink } from "@/components/shared/date-step-link/date-step-link";
import { DateTodayControl } from "@/components/shared/date-today-control/date-today-control";
import { PageHeader, PageTitle } from "@/components/shared/page-header/page-header";
import { shiftNutritionCivilDate } from "@/features/nutrition/domain/nutrition-civil-date";
import type { NutritionDayHeaderProps } from "./nutrition-day-header.types";

const href = (date: string) => `/nutrition?date=${date}`;

/** The active plan's name, the way to change it, and the date with the calendar's controls. */
export function NutritionDayHeader({
  titleId,
  planName,
  civilDate,
  today,
}: NutritionDayHeaderProps) {
  const t = useTranslations("nutrition");
  const locale = useLocale();
  // The civil date is formatted at noon UTC so no time zone moves it to another day.
  const label = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${civilDate}T12:00:00Z`));
  return (
    <>
      <PageHeader
        title={<PageTitle id={titleId}>{planName || t("unnamedPlan")}</PageTitle>}
        actions={
          <Button asChild tone="general">
            <Link href="/programs/nutrition">{t("changePlan")}</Link>
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 fd-text-interface first-letter:uppercase" aria-live="polite">
          {label}
        </p>
        <nav aria-label={t("dateNavigation")} className="inline-flex items-center gap-1.5">
          <DateStepLink
            href={href(shiftNutritionCivilDate(civilDate, -1))}
            label={t("previousDay")}
          >
            <ChevronLeft size={12} aria-hidden="true" />
          </DateStepLink>
          <DateTodayControl href={href(today)} label={t("today")} isToday={civilDate === today} />
          <DateStepLink href={href(shiftNutritionCivilDate(civilDate, 1))} label={t("nextDay")}>
            <ChevronRight size={12} aria-hidden="true" />
          </DateStepLink>
        </nav>
      </div>
    </>
  );
}
