import type { MouseEventHandler } from "react";

export type BackButtonProps = Readonly<{
  /** The page it opens; without it, `onClick` closes a screen that has no address of its own. */
  href?: string;
  /** Names the destination, as the accessible name and the tooltip. */
  label: string;
  className?: string;
  onClick?: MouseEventHandler<HTMLElement>;
}>;
