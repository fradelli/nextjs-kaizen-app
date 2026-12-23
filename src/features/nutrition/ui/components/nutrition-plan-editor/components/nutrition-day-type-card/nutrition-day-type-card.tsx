"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { Checkbox } from "@fradelli/ui/checkbox";
import { useTranslations } from "next-intl";

import { NutritionOrderButtons } from "../nutrition-order-buttons/nutrition-order-buttons";
import { NutritionTextField } from "../nutrition-text-field/nutrition-text-field";
import type { NutritionDayTypeCardProps } from "./nutrition-day-type-card.types";

/** A day type: its name, optional energy range and note, and the meals it uses. */
export function NutritionDayTypeCard({
  dayType,
  index,
  count,
  meals,
  mealName,
  error,
  onChange,
  onMove,
  onRemove,
}: NutritionDayTypeCardProps) {
  const t = useTranslations("nutritionPlans");
  const title = dayType.label.trim() || t("newDayType");
  const energyError = error(`${dayType.id}:energyRange`);
  return (
    <Card className="border-l-4 border-l-category-green">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <CardTitle>
          <h3>
            {index + 1}. {title}
          </h3>
        </CardTitle>
        <NutritionOrderButtons
          name={title}
          index={index}
          count={count}
          onMove={onMove}
          onRemove={onRemove}
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <NutritionTextField
          fieldKey={`${dayType.id}:label`}
          label={t("dayTypeName")}
          value={dayType.label}
          error={error(`${dayType.id}:label`)}
          onChange={(label) => onChange({ ...dayType, label })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <NutritionTextField
            fieldKey={`${dayType.id}:minimumKcal`}
            label={t("minimumKcal")}
            inputMode="numeric"
            value={dayType.minimumKcal}
            error={null}
            onChange={(minimumKcal) => onChange({ ...dayType, minimumKcal })}
          />
          <NutritionTextField
            fieldKey={`${dayType.id}:energyRange`}
            label={t("maximumKcal")}
            inputMode="numeric"
            value={dayType.maximumKcal}
            error={energyError}
            onChange={(maximumKcal) => onChange({ ...dayType, maximumKcal })}
          />
        </div>
        <NutritionTextField
          fieldKey={`${dayType.id}:note`}
          label={t("note")}
          value={dayType.note}
          error={error(`${dayType.id}:note`)}
          onChange={(note) => onChange({ ...dayType, note })}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="fd-text-interface text-muted-foreground">{t("dayTypeMeals")}</legend>
          {meals.length === 0 ? (
            <p className="fd-text-interface text-muted-foreground">{t("dayTypeMealsEmpty")}</p>
          ) : (
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {meals.map((meal) => (
                <label key={meal.key} className="flex min-h-11 items-center gap-2">
                  <Checkbox
                    aria-label={mealName(meal)}
                    checked={dayType.mealIds.includes(meal.id)}
                    onCheckedChange={(checked) =>
                      onChange({
                        ...dayType,
                        mealIds: checked
                          ? [...dayType.mealIds, meal.id]
                          : dayType.mealIds.filter((id) => id !== meal.id),
                      })
                    }
                  />
                  {mealName(meal)}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </CardContent>
    </Card>
  );
}
