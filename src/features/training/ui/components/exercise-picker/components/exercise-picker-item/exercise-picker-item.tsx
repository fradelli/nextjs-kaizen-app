"use client";

import { Button } from "@fradelli/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@fradelli/ui/item";
import { Check, Heart, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import type { ExercisePickerItemProps } from "./exercise-picker-item.types";

const selectedRow = "border-category-purple bg-surface-interactive";
// The name covers the row, so a click anywhere but on the heart selects the exercise.
const selectButton =
  "fd-focus-managed rounded-sm text-left outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-focus-ring disabled:text-muted-foreground";

/** One exercise of the catalog; a selected one shows its place in the selection. */
export function ExercisePickerItem({
  option,
  equipment,
  order,
  single,
  inWorkout,
  favorite,
  onSelect,
  onFavorite,
}: ExercisePickerItemProps) {
  const t = useTranslations("exercisePicker");
  const selected = order > 0;
  const blocked = inWorkout || !option.mapped;
  const details = [
    option.primaryGroups.join(", "),
    equipment.join(", "),
    inWorkout ? t("inWorkout") : "",
    option.mapped ? "" : t("unmapped"),
  ].filter(Boolean);
  return (
    <Item
      variant="outline"
      className={`relative flex-nowrap ${selected ? selectedRow : ""}`}
      render={<li />}
    >
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full fd-text-interface">
          <button
            type="button"
            className={selectButton}
            disabled={blocked}
            aria-pressed={selected}
            aria-label={t("select", { name: option.namePt })}
            onClick={onSelect}
          >
            {option.namePt}
          </button>
        </ItemTitle>
        <ItemDescription>{details.join(" · ")}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`relative z-10 ${favorite ? "text-category-purple" : ""}`}
          aria-pressed={favorite}
          aria-label={t("favorite", { name: option.namePt })}
          onClick={onFavorite}
        >
          <Heart aria-hidden fill={favorite ? "currentColor" : "none"} />
        </Button>
        {blocked ? null : (
          <span
            aria-hidden="true"
            className={`flex size-6 items-center justify-center rounded-md text-xs font-semibold tabular-nums [&_svg]:size-4 ${selected ? "bg-category-purple text-category-purple-foreground" : "bg-surface-interactive text-muted-foreground"}`}
          >
            {selected ? single ? <Check /> : order : <Plus />}
          </span>
        )}
      </ItemActions>
    </Item>
  );
}
