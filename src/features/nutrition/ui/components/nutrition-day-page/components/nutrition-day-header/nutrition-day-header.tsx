import { Button } from "@fradelli/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { shiftNutritionCivilDate } from "@/features/nutrition/domain/nutrition-civil-date";
import type { NutritionDayHeaderProps } from "./nutrition-day-header.types";

const href = (date: string) => `/nutrition?date=${date}`;

/** The active plan's name, the way to change it, and the date of the page. */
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
    <header className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h1 id={titleId} className="min-w-0 break-words fd-text-title">
          {planName || t("unnamedPlan")}
        </h1>
        <Button variant="outline" size="sm" className="shrink-0" asChild>
          <Link href="/plans/nutrition">{t("changePlan")}</Link>
        </Button>
      </div>
      <nav aria-label={t("dateNavigation")} className="flex items-center justify-between gap-2">
        <p className="min-w-0 fd-text-interface first-letter:uppercase" aria-live="polite">
          {label}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="icon" asChild>
            <Link href={href(shiftNutritionCivilDate(civilDate, -1))} aria-label={t("previousDay")}>
              <ChevronLeft aria-hidden />
            </Link>
          </Button>
          {civilDate === today ? (
            <Button variant="outline" size="sm" disabled aria-current="date">
              {t("today")}
            </Button>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href={href(today)}>{t("today")}</Link>
            </Button>
          )}
          <Button variant="outline" size="icon" asChild>
            <Link href={href(shiftNutritionCivilDate(civilDate, 1))} aria-label={t("nextDay")}>
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}
