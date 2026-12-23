import { Badge } from "@fradelli/ui/badge";
import { useTranslations } from "next-intl";

import type { NutritionMealRecordedProps } from "./nutrition-meal-recorded.types";

/** What a concluded meal recorded; reopening the card corrects it. */
export function NutritionMealRecorded({
  label,
  foods,
  description,
  comment,
}: NutritionMealRecordedProps) {
  const t = useTranslations("nutrition");
  return (
    <div className="flex flex-col gap-2 fd-text-interface">
      {label ? <p>{label}</p> : null}
      {description ? <p className="whitespace-pre-wrap">{description}</p> : null}
      {foods.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={t("recordedFoods")}>
          {foods.map((food) => (
            <li
              key={food.key}
              className={food.eaten ? undefined : "text-muted-foreground line-through"}
            >
              <span className="sr-only">{food.eaten ? t("eaten") : t("notEaten")}: </span>
              {[food.food, food.quantity, food.unit].filter(Boolean).join(" ")}
              {food.extra ? (
                <Badge variant="outline" className="ml-2 align-middle">
                  {t("extra")}
                </Badge>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {comment ? (
        <p className="text-xs whitespace-pre-wrap text-muted-foreground">{comment}</p>
      ) : null}
    </div>
  );
}
