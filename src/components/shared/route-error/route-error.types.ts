import type { ReactNode } from "react";

export type RouteErrorProps = Readonly<{
  /** Names the region through `aria-labelledby`. */
  titleId: string;
  title: string;
  description: string;
  onRetry: () => void;
  /** Beside the retry, such as a way back. */
  actions?: ReactNode;
}>;
