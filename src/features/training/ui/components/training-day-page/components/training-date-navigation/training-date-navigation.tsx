"use client";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@fradelli/ui/button";
import { DateStepLink } from "@/components/shared/date-step-link/date-step-link";
import { DateTodayControl } from "@/components/shared/date-today-control/date-today-control";
import { CalendarDayCount } from "./components/calendar-day-count/calendar-day-count";
import { CalendarViewMenu } from "./components/calendar-view-menu/calendar-view-menu";
import { useDateNavigation } from "./hooks/use-date-navigation";
import { trainingDateNavigationStyles as styles } from "./training-date-navigation.styles";
import type { TrainingDateNavigationProps } from "./training-date-navigation.types";

export function TrainingDateNavigation(props: TrainingDateNavigationProps) {
  const t = useTranslations("training");
  const navigation = useDateNavigation(props);
  const { count, changeCount, navigate, todayHref } = navigation;
  const previousIcon = <ChevronLeft size={12} aria-hidden="true" />;
  const nextIcon = <ChevronRight size={12} aria-hidden="true" />;
  const today = (tooltip: boolean) => (
    <DateTodayControl
      href={todayHref}
      label={t("today")}
      isToday={props.dateResolution.status === "valid" && props.dateResolution.isToday}
      navigate={navigate}
      tooltip={tooltip}
    />
  );
  if (props.dateResolution.status === "invalid")
    return (
      <nav className={styles.root} aria-label={t("dateNavigation")}>
        <Button size="icon" variant="ghost" tone="neutral" aria-label={t("previous")} disabled>
          {previousIcon}
        </Button>
        {today(false)}
        <Button size="icon" variant="ghost" tone="neutral" aria-label={t("next")} disabled>
          {nextIcon}
        </Button>
      </nav>
    );
  return (
    <nav className={styles.root} aria-label={t("dateNavigation")}>
      <div className="hidden md:block">
        <CalendarViewMenu count={count} onChange={changeCount} />
      </div>
      <DateStepLink
        href={navigation.previousDayHref}
        label={t("previous")}
        navigate={navigate}
        className={styles.mobileOnly}
      >
        {previousIcon}
      </DateStepLink>
      <DateStepLink
        href={navigation.previousRangeHref}
        label={t("openPreviousDay")}
        navigate={navigate}
        className={styles.desktopOnly}
      >
        {previousIcon}
      </DateStepLink>
      {today(true)}
      <DateStepLink
        href={navigation.nextDayHref}
        label={t("next")}
        navigate={navigate}
        className={styles.mobileOnly}
      >
        {nextIcon}
      </DateStepLink>
      <DateStepLink
        href={navigation.nextRangeHref}
        label={t("next")}
        navigate={navigate}
        className={styles.desktopOnly}
      >
        {nextIcon}
      </DateStepLink>
      <CalendarDayCount count={count} onChange={changeCount} />
    </nav>
  );
}
