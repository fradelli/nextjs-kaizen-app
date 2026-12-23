"use client";

import { Alert, AlertDescription } from "@fradelli/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import {
  initialNutritionMealDraft,
  type NutritionFoodDraft,
  type NutritionMealDraft,
} from "@/features/nutrition/domain/nutrition-meal-draft";
import { standardNutritionMeals } from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import { NutritionAddFoodDialog } from "./components/nutrition-add-food-dialog/nutrition-add-food-dialog";
import { NutritionOptionCard } from "./components/nutrition-option-card/nutrition-option-card";
import { NutritionOptionCarousel } from "./components/nutrition-option-carousel/nutrition-option-carousel";
import { NutritionMealRecorded } from "./components/nutrition-meal-recorded/nutrition-meal-recorded";
import { nutritionMealCardStyles } from "./nutrition-meal-card.styles";
import type { NutritionMealCardProps } from "./nutrition-meal-card.types";

/**
 * One meal of the day. Each option is its own card; several slide as a carousel, and moving
 * between them keeps what was changed and records nothing. Only one option can be concluded.
 */
export function NutritionMealCard({
  civilDate,
  planVersionId,
  meal,
  record,
}: NutritionMealCardProps) {
  const t = useTranslations("nutrition");
  const [draft, setDraft] = useState<NutritionMealDraft>(() => initialNutritionMealDraft(meal));
  const [adding, setAdding] = useState(false);
  const [comment, setComment] = useState(meal.execution?.comment ?? "");
  const [problem, setProblem] = useState<"conflict" | "error" | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const status = meal.execution?.status ?? "pending";
  const concluded = status !== "pending";
  // An earlier record may have no list of foods. Only "as planned" tells what was eaten then; the
  // plan's foods must not show as eaten for any other status.
  const foodsKnown = Boolean(meal.execution?.items) || status === "followed_plan";
  // One key per attempt: a retry of the same change is safe to repeat.
  const attempt = useRef<{ signature: string; id: string } | null>(null);
  const extraCount = useRef(0);
  const total = meal.options.length;
  const titleId = `meal-${meal.mealDefinitionId}-title`;
  const mealName = useMealName();
  const name = mealName(meal.mealId, meal.label);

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

  const operationId = (payload: unknown) => {
    const signature = JSON.stringify(payload);
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, id: crypto.randomUUID() };
    return attempt.current.id;
  };

  const toggle = () => {
    setProblem(null);
    const option = meal.options[draft.current];
    const base = {
      civilDate,
      planVersionId,
      mealDefinitionId: meal.mealDefinitionId,
      expectedRevision: meal.execution?.revision ?? null,
    };
    const payload = concluded
      ? { ...base, action: "reopen" as const }
      : {
          ...base,
          action: "conclude" as const,
          optionDefinitionId: option!.optionDefinitionId,
          comment: comment.trim() || null,
          // Only the option on screen counts.
          items: (draft.options[draft.current] ?? []).map((food) => ({
            food: food.food,
            quantity: food.quantity.trim() === "" ? null : food.quantity,
            unit: food.unit === "" ? null : food.unit,
            eaten: food.eaten,
            extra: food.extra,
          })),
        };
    startTransition(async () => {
      try {
        const result = await record({ ...payload, operationId: operationId(payload) });
        if (result.status === "saved") router.refresh();
        else setProblem(result.status === "conflict" ? "conflict" : "error");
      } catch {
        // What was typed stays on the card.
        setProblem("error");
      }
    });
  };

  // The concluded option stays where it was recorded; the others wait until it is reopened.
  const recordedIndex = meal.options.findIndex(
    (option) => option.optionDefinitionId === meal.execution?.chosenOptionDefinitionId,
  );
  const concludedIndex = concluded ? Math.max(0, recordedIndex) : -1;
  const slides = meal.options.map((option, optionIndex) => {
    const isConcluded = optionIndex === concludedIndex;
    const meta = [meal.defaultTime, t(`mealStatus.${isConcluded ? status : "pending"}`)]
      .filter(Boolean)
      .join(" · ");
    const optionLine = [
      option.label || null,
      total > 1 ? t("optionOf", { current: optionIndex + 1, total }) : null,
      total > 1 && optionIndex === 0 ? t("defaultOption") : null,
    ]
      .filter(Boolean)
      .join(" · ");
    const id = `${meal.mealDefinitionId}-${optionIndex}`;
    return (
      <NutritionOptionCard
        key={option.optionDefinitionId}
        id={id}
        titleId={`${titleId}-${optionIndex}`}
        title={<h2 id={`${titleId}-${optionIndex}`}>{name}</h2>}
        meta={meta}
        optionLine={optionLine || null}
        note={option.note ?? null}
        status={status}
        concluded={isConcluded}
        locked={concluded && !isConcluded}
        pending={pending}
        toggleLabel={
          isConcluded ? t("reopenMeal", { meal: name }) : t("concludeMeal", { meal: name })
        }
        onToggle={toggle}
        foods={draft.options[optionIndex] ?? []}
        onChangeFood={(key, change) => changeFood(optionIndex, key, change)}
        onAddFood={() => setAdding(true)}
        comment={comment}
        onComment={setComment}
        problem={
          problem && optionIndex === draft.current ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>
                {problem === "conflict" ? t("recordConflict") : t("recordError")}
              </AlertDescription>
            </Alert>
          ) : null
        }
        recorded={
          <NutritionMealRecorded
            label=""
            foods={foodsKnown ? (draft.options[optionIndex] ?? []) : []}
            description={foodsKnown ? null : (meal.execution?.alternativeDescription ?? null)}
            comment={meal.execution?.comment ?? null}
          />
        }
      />
    );
  });

  return (
    <section aria-label={name}>
      {total === 0 ? (
        <Card role="article" surface="solid" size="sm">
          <CardHeader className={`border-l-2 pl-3 ${nutritionMealCardStyles.status.pending}`}>
            <CardTitle asChild>
              <p>{name}</p>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="fd-text-interface text-muted-foreground">{t("noOptions")}</p>
          </CardContent>
        </Card>
      ) : total === 1 ? (
        slides[0]
      ) : (
        <NutritionOptionCarousel
          label={t("optionsOf", { meal: name })}
          current={draft.current}
          onCurrentChange={(index) => setDraft((value) => ({ ...value, current: index }))}
          slides={slides}
        />
      )}
      <NutritionAddFoodDialog
        open={adding}
        mealName={name}
        onOpenChange={setAdding}
        onAdd={(food) => {
          addFood(food);
          setAdding(false);
        }}
      />
    </section>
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
