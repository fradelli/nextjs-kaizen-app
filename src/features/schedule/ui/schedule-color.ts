import { isPastelColor } from "../domain/schedule-colors";

/** Pastel colors of the design system have no solid token. */
export function solidColor(color: string) {
  return `var(--fd-primitive-color-${color}-${isPastelColor(color) ? "400" : "solid"})`;
}
