"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@fradelli/ui/button";
import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { CalendarDateLink } from "./components/calendar-date-link/calendar-date-link";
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
  const todayLink = (
    <Button variant="secondary" tone="neutral" asChild>
      <Link
        prefetch={false}
        href={todayHref}
        aria-keyshortcuts="T"
        onNavigate={(event) => {
          event.preventDefault();
          navigate(todayHref);
        }}
      >
        {t("today")}
      </Link>
    </Button>
  );
  if (props.dateResolution.status === "invalid")
    return (
      <nav className={styles.root} aria-label={t("dateNavigation")}>
        <Button size="icon" variant="ghost" tone="neutral" aria-label={t("previous")} disabled>
          {previousIcon}
        </Button>
        {todayLink}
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
      <CalendarDateLink
        href={navigation.previousDayHref}
        label={t("previous")}
        navigate={navigate}
        className={styles.mobileOnly}
      >
        {previousIcon}
      </CalendarDateLink>
      <CalendarDateLink
        href={navigation.previousRangeHref}
        label={t("openPreviousDay")}
        navigate={navigate}
        className={styles.desktopOnly}
      >
        {previousIcon}
      </CalendarDateLink>
      <ControlTooltip label={t("today")} shortcut="T">
        {props.dateResolution.isToday ? (
          <Button type="button" tone="neutral" variant="default" disabled aria-current="date">
            {t("today")}
          </Button>
        ) : (
          todayLink
        )}
      </ControlTooltip>
      <CalendarDateLink
        href={navigation.nextDayHref}
        label={t("next")}
        navigate={navigate}
        className={styles.mobileOnly}
      >
        {nextIcon}
      </CalendarDateLink>
      <CalendarDateLink
        href={navigation.nextRangeHref}
        label={t("next")}
        navigate={navigate}
        className={styles.desktopOnly}
      >
        {nextIcon}
      </CalendarDateLink>
      <CalendarDayCount count={count} onChange={changeCount} />
    </nav>
  );
}
