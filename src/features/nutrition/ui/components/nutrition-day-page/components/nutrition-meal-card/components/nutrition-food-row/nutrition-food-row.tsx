"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Checkbox } from "@fradelli/ui/checkbox";
import { Input } from "@fradelli/ui/input";
import { useTranslations } from "next-intl";

import type { NutritionFoodRowProps } from "./nutrition-food-row.types";

/** A food with its quantity, as text, and whether it was eaten; it starts checked. */
export function NutritionFoodRow({ id, food, onChange, onRemove }: NutritionFoodRowProps) {
  const t = useTranslations("nutrition");
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)_2.75rem] items-center gap-2 border-b border-border pb-2"
      data-eaten={food.eaten}
    >
      <div className="min-w-0">
        <p
          className={`fd-text-interface break-words ${food.eaten ? "" : "text-muted-foreground line-through"}`}
        >
          {food.food}
          {food.extra ? (
            <Badge variant="outline" className="ml-2 align-middle">
              {t("extra")}
            </Badge>
          ) : null}
        </p>
        {food.extra ? (
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRemove}>
            {t("removeFood", { food: food.food })}
          </Button>
        ) : null}
      </div>
      <div className="flex min-w-0 items-center gap-1">
        <Input
          id={`${id}-quantity`}
          className={`min-w-0 text-center ${food.eaten ? "border-status-success-border" : ""}`}
          value={food.quantity}
          maxLength={40}
          disabled={!food.eaten}
          aria-label={t("quantityOf", { food: food.food })}
          onChange={(event) => onChange({ quantity: event.currentTarget.value })}
        />
        {food.unit ? (
          <span className="shrink-0 text-xs break-words text-muted-foreground">{food.unit}</span>
        ) : null}
      </div>
      <Checkbox
        checked={food.eaten}
        aria-label={t("ateFood", { food: food.food })}
        onCheckedChange={(checked) => onChange({ eaten: checked === true })}
        className="justify-self-center data-checked:border-status-success-border data-checked:bg-status-success-subtle data-checked:text-status-success dark:data-checked:bg-status-success-subtle"
      />
    </div>
  );
}
