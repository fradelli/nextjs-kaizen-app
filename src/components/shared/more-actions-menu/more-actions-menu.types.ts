import type { ReactNode, RefObject } from "react";

export type MoreActionsMenuItem = Readonly<{
  key: string;
  label: string;
  /** A Lucide icon, hidden from assistive technology. */
  icon?: ReactNode;
  destructive?: boolean;
  /** Shown on the right of an unavailable item, such as "Coming soon". */
  unavailableHint?: string;
  onSelect?: () => void;
}>;

export type MoreActionsMenuProps = Readonly<{
  /** The accessible name of the trigger, such as "More actions: Push Workout". */
  label: string;
  items: readonly MoreActionsMenuItem[];
  /** Receives focus back after a dialog opened from the menu closes. */
  triggerRef?: RefObject<HTMLButtonElement | null>;
}>;
