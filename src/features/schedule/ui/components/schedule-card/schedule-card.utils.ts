import type { CSSProperties } from "react";
import { isPastelColor, isScheduleColor } from "../../../domain/schedule-colors";
import { solidColor } from "../../schedule-color";
import { localParts } from "../../schedule-format";

export function isElapsed({ endsAt }: { endsAt: string | null }, date: string) {
  return endsAt ? new Date(endsAt) < new Date() : date < localParts(new Date().toISOString()).date;
}

export function scheduleCardColors(key: string | null): CSSProperties {
  if (!isScheduleColor(key)) return {};
  const pastel = isPastelColor(key);
  return {
    "--event-background": pastel
      ? `color-mix(in srgb, var(--fd-primitive-color-${key}-400) 35%, var(--fd-color-surface-elevated))`
      : `var(--fd-primitive-color-${key}-subtle)`,
    "--event-border": solidColor(key),
    "--event-edge": "3px",
  } as CSSProperties;
}
