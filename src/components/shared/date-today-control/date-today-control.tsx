"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@fradelli/ui/button";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import type { DateTodayControlProps } from "./date-today-control.types";
import { useTodayShortcut } from "./hooks/use-today-shortcut";

/** "Hoje" between the date arrows, with the T shortcut, as in the calendar toolbar. */
export function DateTodayControl({
  href,
  label,
  isToday,
  navigate,
  tooltip = true,
}: DateTodayControlProps) {
  const router = useRouter();
  const go = navigate ?? ((target: string) => router.push(target));
  useTodayShortcut(() => go(href));
  const link = (
    <Button variant="secondary" tone="neutral" asChild>
      <Link
        prefetch={false}
        href={href}
        aria-keyshortcuts="T"
        onNavigate={(event) => {
          event.preventDefault();
          go(href);
        }}
      >
        {label}
      </Link>
    </Button>
  );
  if (!tooltip) return link;
  return (
    <ControlTooltip label={label} shortcut="T">
      {isToday ? (
        <Button type="button" tone="neutral" variant="default" disabled aria-current="date">
          {label}
        </Button>
      ) : (
        link
      )}
    </ControlTooltip>
  );
}
