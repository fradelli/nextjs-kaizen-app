import type { MouseEvent } from "react";

export type BackButtonProps = Readonly<{
  href: string;
  /** Names the destination, as the accessible name and the tooltip. */
  label: string;
  className?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}>;
