"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Checkbox } from "@fradelli/ui/checkbox";
import { Input } from "@fradelli/ui/input";
import { useTranslations } from "next-intl";

import { nutritionMealCardStyles as styles } from "../../nutrition-meal-card.styles";
import type { NutritionFoodRowProps } from "./nutrition-food-row.types";

/**
 * A food with its quantity, as text, and whether it was eaten; it starts checked. The columns
 * follow the set table of the exercise card, and the unit sits under the food's name.
 */
export function NutritionFoodRow({
  id,
  food,
  disabled,
  onChange,
  onRemove,
}: NutritionFoodRowProps) {
  const t = useTranslations("nutrition");
  return (
    <div
      className={`${styles.columns} items-center border-b border-border pb-2`}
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
        {food.unit ? (
          <p className="text-xs break-words text-muted-foreground">{food.unit}</p>
        ) : null}
        {food.extra && !disabled ? (
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRemove}>
            {t("removeFood", { food: food.food })}
          </Button>
        ) : null}
      </div>
      <Input
        id={`${id}-quantity`}
        className={`min-w-0 text-center ${food.eaten ? "border-status-success-border" : ""}`}
        value={food.quantity}
        maxLength={40}
        disabled={disabled || !food.eaten}
        aria-label={
          food.unit
            ? t("quantityOfUnit", { food: food.food, unit: food.unit })
            : t("quantityOf", { food: food.food })
        }
        onChange={(event) => onChange({ quantity: event.currentTarget.value })}
      />
      <Checkbox
        checked={food.eaten}
        disabled={disabled}
        aria-label={t("ateFood", { food: food.food })}
        onCheckedChange={(checked) => onChange({ eaten: checked === true })}
        className="justify-self-center data-checked:border-status-success-border data-checked:bg-status-success-subtle data-checked:text-status-success dark:data-checked:bg-status-success-subtle"
      />
    </div>
  );
}
