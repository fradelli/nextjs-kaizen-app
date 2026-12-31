"use client";

import { Button } from "@fradelli/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import { EllipsisVertical } from "lucide-react";

import { moreActionsMenuStyles } from "./more-actions-menu.styles";
import type { MoreActionsMenuProps } from "./more-actions-menu.types";

/** The "⋯" menu of a card or page: every action on the thing, including the destructive ones. */
export function MoreActionsMenu({ label, items, triggerRef }: MoreActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        ref={triggerRef}
        render={
          <Button
            variant="ghost"
            tone="neutral"
            size="icon"
            aria-label={label}
            className={moreActionsMenuStyles.trigger}
          />
        }
      >
        <EllipsisVertical aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={moreActionsMenuStyles.content}>
        {items.map((item) => (
          <DropdownMenuItem
            key={item.key}
            variant={item.destructive ? "destructive" : "default"}
            disabled={Boolean(item.unavailableHint)}
            onClick={item.onSelect}
          >
            {item.icon}
            {item.label}
            {item.unavailableHint ? (
              <DropdownMenuShortcut>{item.unavailableHint}</DropdownMenuShortcut>
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
