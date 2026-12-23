"use client";

import { Button } from "@fradelli/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import {
  initialNutritionMealDraft,
  type NutritionFoodDraft,
  type NutritionMealDraft,
} from "@/features/nutrition/domain/nutrition-meal-draft";
import { standardNutritionMeals } from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import { NutritionAddFoodDialog } from "./components/nutrition-add-food-dialog/nutrition-add-food-dialog";
import { NutritionFoodRow } from "./components/nutrition-food-row/nutrition-food-row";
import { nutritionMealCardStyles } from "./nutrition-meal-card.styles";
import type { NutritionMealCardProps } from "./nutrition-meal-card.types";

/**
 * One meal of the day in the style of the exercise card. Several options show as a carousel;
 * moving between them keeps what was changed and records nothing.
 */
export function NutritionMealCard({ meal }: NutritionMealCardProps) {
  const t = useTranslations("nutrition");
  const [draft, setDraft] = useState<NutritionMealDraft>(() => initialNutritionMealDraft(meal));
  const [adding, setAdding] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const extraCount = useRef(0);
  const total = meal.options.length;
  const titleId = `meal-${meal.mealDefinitionId}-title`;
  const mealName = useMealName();
  const name = mealName(meal.mealId, meal.label);

  const current = draft.current;
  // Keeps the track on the option in state, for the arrows and a recorded option.
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const left = current * element.clientWidth;
    if (Math.abs(element.scrollLeft - left) > 4) element.scrollTo({ left });
  }, [current]);

  const onScroll = () => {
    const element = track.current;
    if (!element || element.clientWidth === 0) return;
    const index = Math.round(element.scrollLeft / element.clientWidth);
    const next = Math.max(0, Math.min(total - 1, index));
    if (next !== draft.current) setDraft((value) => ({ ...value, current: next }));
  };

  const changeFood = (
    optionIndex: number,
    key: string,
    change: Partial<NutritionFoodDraft> | null,
  ) =>
    setDraft((value) => ({
      ...value,
      options: value.options.map((foods, index) =>
        index !== optionIndex
          ? foods
          : change === null
            ? foods.filter((food) => food.key !== key)
            : foods.map((food) => (food.key === key ? { ...food, ...change } : food)),
      ),
    }));

  const addFood = (food: Pick<NutritionFoodDraft, "food" | "quantity" | "unit">) => {
    extraCount.current += 1;
    setDraft((value) => ({
      ...value,
      options: value.options.map((foods, index) =>
        index === value.current
          ? [...foods, { ...food, key: `extra-${extraCount.current}`, eaten: true, extra: true }]
          : foods,
      ),
    }));
  };

  return (
    <Card role="article" surface="solid" size="sm" aria-labelledby={titleId}>
      <CardHeader className={`border-l-2 pl-3 ${nutritionMealCardStyles.status.open}`}>
        <CardTitle asChild>
          <h2 id={titleId}>{name}</h2>
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {meal.defaultTime ? `${meal.defaultTime} · ` : ""}
          {t("mealOpen")}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {total === 0 ? (
          <p className="fd-text-interface text-muted-foreground">{t("noOptions")}</p>
        ) : (
          <div
            ref={track}
            className={nutritionMealCardStyles.track}
            onScroll={onScroll}
            aria-roledescription={total > 1 ? t("carousel") : undefined}
          >
            {meal.options.map((option, optionIndex) => {
              const foods = draft.options[optionIndex] ?? [];
              const onScreen = optionIndex === draft.current;
              return (
                <div
                  key={option.optionDefinitionId}
                  className={nutritionMealCardStyles.slide}
                  role={total > 1 ? "group" : undefined}
                  aria-roledescription={total > 1 ? t("slide") : undefined}
                  aria-label={
                    total > 1 ? t("optionOf", { current: optionIndex + 1, total }) : undefined
                  }
                  inert={!onScreen}
                >
                  {total > 1 || option.label ? (
                    <p className="mb-2 fd-text-interface">
                      {option.label}
                      {optionIndex === 0 && total > 1 ? (
                        <span className="text-muted-foreground"> · {t("defaultOption")}</span>
                      ) : null}
                    </p>
                  ) : null}
                  {option.note ? (
                    <p className="mb-2 text-xs whitespace-pre-wrap text-muted-foreground">
                      {option.note}
                    </p>
                  ) : null}
                  <div className="flex flex-col gap-2">
                    <div
                      className="grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)_2.75rem] gap-2 text-xs text-muted-foreground"
                      aria-hidden
                    >
                      <span>{t("food")}</span>
                      <span>{t("quantity")}</span>
                      <span className="text-center">{t("ate")}</span>
                    </div>
                    {foods.map((food) => (
                      <NutritionFoodRow
                        key={food.key}
                        id={`${meal.mealDefinitionId}-${food.key}`}
                        food={food}
                        onChange={(change) => changeFood(optionIndex, food.key, change)}
                        onRemove={() => changeFood(optionIndex, food.key, null)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {total > 1 ? (
          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t("previousOption", { meal: name })}
              disabled={draft.current === 0}
              onClick={() => setDraft((value) => ({ ...value, current: value.current - 1 }))}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {t("optionOf", { current: draft.current + 1, total })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t("nextOption", { meal: name })}
              disabled={draft.current === total - 1}
              onClick={() => setDraft((value) => ({ ...value, current: value.current + 1 }))}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        ) : null}
        {total > 0 ? (
          <Button
            type="button"
            tone="general"
            className="self-start"
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden />
            {t("addFood")}
          </Button>
        ) : null}
      </CardContent>
      <NutritionAddFoodDialog
        open={adding}
        mealName={name}
        onOpenChange={setAdding}
        onAdd={(food) => {
          addFood(food);
          setAdding(false);
        }}
      />
    </Card>
  );
}

/** The translated name of a standard meal; any other label shows as written. */
function useMealName() {
  const t = useTranslations("nutritionPlans");
  return (mealId: string, label: string) => {
    const key = `standardMeals.${mealId}` as Parameters<typeof t>[0];
    return t.has(key) && label === standardNutritionMeals.find((meal) => meal.id === mealId)?.label
      ? t(key)
      : label;
  };
}
