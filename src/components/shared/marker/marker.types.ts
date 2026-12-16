import type { ReactNode } from "react";

export type MarkerProps = Readonly<{
  /** An icon, hidden from assistive technology, or a short letter such as A, B, C. */
  children: ReactNode;
  tone?: "accent" | "neutral";
}>;
