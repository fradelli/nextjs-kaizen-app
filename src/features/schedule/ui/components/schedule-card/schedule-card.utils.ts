import type { CSSProperties } from "react";
import { scheduleColors } from "../../../domain/schedule-colors";

export function scheduleCardColors(key: string | null): CSSProperties {
  if (!key || !scheduleColors.includes(key as (typeof scheduleColors)[number])) return {};
  const pastel = ["lilac", "sage", "peach", "sky", "rose"].includes(key);
  return {
    "--event-background": pastel
      ? `color-mix(in srgb, var(--fd-primitive-color-${key}-400) 35%, var(--fd-color-surface-elevated))`
      : `var(--fd-primitive-color-${key}-subtle)`,
    "--event-border": `var(--fd-primitive-color-${key}-${pastel ? "400" : "solid"})`,
    "--event-edge": "3px",
  } as CSSProperties;
}
