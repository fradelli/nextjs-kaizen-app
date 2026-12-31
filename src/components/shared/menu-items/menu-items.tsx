"use client";

import { DropdownMenuItem, DropdownMenuShortcut } from "@fradelli/ui/dropdown-menu";

import type { MenuItemsProps } from "./menu-items.types";

/** The actions of a menu, built from data: the "⋯" menu and the menu of a handle show the same. */
export function MenuItems({ items }: MenuItemsProps) {
  return items.map((item) => (
    <DropdownMenuItem
      key={item.key}
      variant={item.destructive ? "destructive" : "default"}
      disabled={item.disabled || Boolean(item.unavailableHint)}
      onClick={item.onSelect}
    >
      {item.icon}
      {item.label}
      {item.unavailableHint ? (
        <DropdownMenuShortcut>{item.unavailableHint}</DropdownMenuShortcut>
      ) : null}
    </DropdownMenuItem>
  ));
}
