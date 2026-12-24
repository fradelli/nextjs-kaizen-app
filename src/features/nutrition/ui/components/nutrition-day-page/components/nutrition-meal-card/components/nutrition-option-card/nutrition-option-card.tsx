"use client";

import { Button } from "@fradelli/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { Field, FieldLabel } from "@fradelli/ui/field";
import { Switch } from "@fradelli/ui/switch";
import { Textarea } from "@fradelli/ui/textarea";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { nutritionMealCardStyles as styles } from "../../nutrition-meal-card.styles";
import { NutritionFoodRow } from "../nutrition-food-row/nutrition-food-row";
import type { NutritionOptionCardProps } from "./nutrition-option-card.types";

/** One option of a meal in the style of the exercise card, with its own conclude switch. */
export function NutritionOptionCard(props: NutritionOptionCardProps) {
  const t = useTranslations("nutrition");
  const { concluded, locked } = props;
  const status = concluded ? props.status : "pending";
  return (
    <Card role="article" surface="solid" size="sm" aria-labelledby={props.titleId}>
      <CardHeader
        className={`flex items-start justify-between gap-2 border-l-2 pl-3 ${styles.status[status]}`}
      >
        <div className="min-w-0">
          <CardTitle asChild>{props.title}</CardTitle>
          <p className="text-xs text-muted-foreground">{props.meta}</p>
          {props.optionLine ? (
            <p className="text-xs text-muted-foreground">{props.optionLine}</p>
          ) : null}
          {props.note ? (
            <p className="text-xs whitespace-pre-wrap text-muted-foreground">{props.note}</p>
          ) : null}
        </div>
        <Switch
          className="shrink-0"
          checked={concluded}
          disabled={props.pending || locked}
          onCheckedChange={() => props.onToggle()}
          aria-label={props.toggleLabel}
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {props.problem}
        {locked ? (
          <p className="text-xs text-muted-foreground">{t("otherOptionConcluded")}</p>
        ) : null}
        {concluded ? (
          props.recorded
        ) : (
          <>
            <fieldset disabled={locked} className="flex min-w-0 flex-col gap-2 fd-text-interface">
              <div className={`${styles.columns} text-xs text-muted-foreground`} aria-hidden>
                <span>{t("food")}</span>
                <span className="text-center">{t("quantity")}</span>
                <span className="text-center">{t("ate")}</span>
              </div>
              {props.foods.map((food) => (
                <NutritionFoodRow
                  key={food.key}
                  id={`${props.id}-${food.key}`}
                  food={food}
                  disabled={locked}
                  onChange={(change) => props.onChangeFood(food.key, change)}
                  onRemove={() => props.onChangeFood(food.key, null)}
                />
              ))}
            </fieldset>
            {locked ? null : (
              <>
                <Button
                  type="button"
                  tone="general"
                  className="self-start"
                  onClick={props.onAddFood}
                >
                  <Plus aria-hidden />
                  {t("addFood")}
                </Button>
                <Field>
                  <FieldLabel htmlFor={`${props.id}-comment`}>{t("comment")}</FieldLabel>
                  <Textarea
                    id={`${props.id}-comment`}
                    value={props.comment}
                    maxLength={1000}
                    rows={2}
                    onChange={(event) => props.onComment(event.currentTarget.value)}
                  />
                </Field>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
