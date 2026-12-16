import { markerStyles } from "./marker.styles";
import type { MarkerProps } from "./marker.types";

/** The square tile beside a title: a plan, a workout letter, or a warm-up. Decorative. */
export function Marker({ children, tone = "accent" }: MarkerProps) {
  return (
    <span aria-hidden="true" className={`${markerStyles.root} ${markerStyles.tone[tone]}`}>
      {children}
    </span>
  );
}
