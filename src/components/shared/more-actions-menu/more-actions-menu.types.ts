import type { RefObject } from "react";

import type { MenuItem } from "@/components/shared/menu-items/menu-items.types";

export type MoreActionsMenuProps = Readonly<{
  /** The accessible name of the trigger, such as "More actions: Push Workout". */
  label: string;
  items: readonly MenuItem[];
  disabled?: boolean;
  /** Receives focus back after a dialog opened from the menu closes. */
  triggerRef?: RefObject<HTMLButtonElement | null>;
}>;
