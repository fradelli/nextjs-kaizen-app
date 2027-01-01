"use client";

import { Button } from "@fradelli/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@fradelli/ui/dropdown-menu";
import { EllipsisVertical } from "lucide-react";

import { MenuItems } from "@/components/shared/menu-items/menu-items";
import { moreActionsMenuStyles } from "./more-actions-menu.styles";
import type { MoreActionsMenuProps } from "./more-actions-menu.types";

/** The "⋯" menu of a card or page: every action on the thing, including the destructive ones. */
export function MoreActionsMenu({ label, items, disabled, triggerRef }: MoreActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        ref={triggerRef}
        disabled={disabled}
        render={
          <Button
            variant="ghost"
            tone="neutral"
            size="icon"
            aria-label={label}
            className={moreActionsMenuStyles.trigger}
            // Inside a row that moves, a press on the menu never holds the row.
            data-no-drag
          />
        }
      >
        <EllipsisVertical aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={moreActionsMenuStyles.content}>
        <MenuItems items={items} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
