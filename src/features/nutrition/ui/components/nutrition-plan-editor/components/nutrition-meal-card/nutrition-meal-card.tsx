"use client";

import { Button } from "@fradelli/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { Switch } from "@fradelli/ui/switch";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { emptyOption, move } from "../../nutrition-plan-editor.utils";
import { NutritionOptionCard } from "../nutrition-option-card/nutrition-option-card";
import { NutritionOrderButtons } from "../nutrition-order-buttons/nutrition-order-buttons";
import { NutritionTextField } from "../nutrition-text-field/nutrition-text-field";
import type { NutritionMealCardProps } from "./nutrition-meal-card.types";

/**
 * A meal: its name comes from the standard list (or the stored plan) and is not typed here.
 * It opens to show its time, whether it is required, its note, and its options in order.
 */
export function NutritionMealCard({
  meal,
  name,
  index,
  count,
  open,
  onToggleOpen,
  error,
  onChange,
  onMove,
  onRemove,
}: NutritionMealCardProps) {
  const t = useTranslations("nutritionPlans");
  const panelId = `nutrition-meal-${meal.id}`;
  const requiredId = `${panelId}-required`;
  return (
    <Card className="border-l-4 border-l-category-purple">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <CardTitle>
          <h3>
            {index + 1}. {name}
            {meal.defaultTime.trim() ? ` · ${meal.defaultTime.trim()}` : ""}
          </h3>
        </CardTitle>
        <NutritionOrderButtons
          name={name}
          index={index}
          count={count}
          onMove={onMove}
          onRemove={onRemove}
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Button
          type="button"
          variant="outline"
          className="self-start"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggleOpen}
        >
          {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
          {open ? t("collapse") : t("expand")} · {t("options", { count: meal.options.length })}
        </Button>
        {open ? (
          <div id={panelId} className="flex flex-col gap-3">
            <NutritionTextField
              fieldKey={`${meal.id}:defaultTime`}
              label={t("mealTime")}
              placeholder="07:30"
              value={meal.defaultTime}
              error={error(`${meal.id}:defaultTime`)}
              onChange={(defaultTime) => onChange({ ...meal, defaultTime })}
            />
            <label htmlFor={requiredId} className="flex min-h-11 items-center gap-2">
              <Switch
                id={requiredId}
                checked={meal.required}
                onCheckedChange={(required) => onChange({ ...meal, required })}
              />
              {t("required")}
            </label>
            <NutritionTextField
              fieldKey={`${meal.id}:note`}
              label={t("note")}
              value={meal.note}
              error={error(`${meal.id}:note`)}
              onChange={(note) => onChange({ ...meal, note })}
            />
            {meal.options.map((option, position) => (
              <NutritionOptionCard
                key={option.key}
                option={option}
                index={position}
                count={meal.options.length}
                error={error}
                onChange={(changed) =>
                  onChange({
                    ...meal,
                    options: meal.options.map((entry, at) => (at === position ? changed : entry)),
                  })
                }
                onMove={(offset) =>
                  onChange({ ...meal, options: move(meal.options, position, offset) })
                }
                onRemove={() =>
                  onChange({ ...meal, options: meal.options.filter((_, at) => at !== position) })
                }
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="self-start"
              onClick={() => onChange({ ...meal, options: [...meal.options, emptyOption()] })}
            >
              <Plus aria-hidden />
              {t("addOption")}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
