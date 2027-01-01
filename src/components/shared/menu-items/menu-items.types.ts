import type { ReactNode } from "react";

export type MenuItem = Readonly<{
  key: string;
  label: string;
  /** A Lucide icon, hidden from assistive technology. */
  icon?: ReactNode;
  destructive?: boolean;
  /** Shown but not available now, such as moving up the first item. */
  disabled?: boolean;
  /** Shown on the right of an unavailable item, such as "Coming soon". */
  unavailableHint?: string;
  onSelect?: () => void;
}>;

export type MenuItemsProps = Readonly<{ items: readonly MenuItem[] }>;
