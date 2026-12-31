"use client";

import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@fradelli/ui/dropdown-menu";
import { useTranslations } from "next-intl";

import type { WorkoutSetMenuProps } from "./workout-set-menu.types";

/** What the number of a set opens: its type. Everything else is edited in the row. */
export function WorkoutSetMenu({ kind, onKind }: WorkoutSetMenuProps) {
  const t = useTranslations("programEditor");
  return (
    <DropdownMenuRadioGroup
      value={kind}
      onValueChange={(next) => {
        if (next !== kind) onKind(next === "warmup" ? "warmup" : "work");
      }}
    >
      <DropdownMenuRadioItem value="work" closeOnClick>
        {t("kindWork")}
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="warmup" closeOnClick>
        {t("kindWarmup")}
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
}
