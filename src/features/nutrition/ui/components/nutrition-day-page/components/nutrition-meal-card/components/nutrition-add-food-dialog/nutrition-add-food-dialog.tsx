"use client";

import { Button } from "@fradelli/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@fradelli/ui/dialog";
import { Field, FieldError, FieldLabel } from "@fradelli/ui/field";
import { Input } from "@fradelli/ui/input";
import { NativeSelect, NativeSelectOption } from "@fradelli/ui/native-select";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  nutritionExtraUnits,
  type NutritionExtraUnit,
} from "@/features/nutrition/domain/nutrition-meal-draft";
import type { NutritionAddFoodDialogProps } from "./nutrition-add-food-dialog.types";

/** A food eaten beyond the plan, typed as text, for this day only; the plan never changes. */
export function NutritionAddFoodDialog({
  open,
  mealName,
  onOpenChange,
  onAdd,
}: NutritionAddFoodDialogProps) {
  const t = useTranslations("nutrition");
  const [food, setFood] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<NutritionExtraUnit>("g");
  const [tried, setTried] = useState(false);
  const missing = food.trim() === "";

  const change = (next: boolean) => {
    if (!next) {
      setFood("");
      setQuantity("");
      setUnit("g");
      setTried(false);
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent closeLabel={t("cancel")}>
        <DialogTitle>{t("addFoodTitle", { meal: mealName })}</DialogTitle>
        <DialogDescription>{t("addFoodNote")}</DialogDescription>
        <form
          className="flex flex-col gap-3"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTried(true);
            if (missing) return;
            onAdd({ food: food.trim(), quantity: quantity.trim(), unit });
            change(false);
          }}
        >
          <Field data-invalid={tried && missing ? true : undefined}>
            <FieldLabel htmlFor="nutrition-extra-food">{t("food")}</FieldLabel>
            <Input
              id="nutrition-extra-food"
              value={food}
              maxLength={120}
              autoComplete="off"
              aria-invalid={tried && missing ? true : undefined}
              onChange={(event) => setFood(event.currentTarget.value)}
            />
            {tried && missing ? <FieldError>{t("foodRequired")}</FieldError> : null}
          </Field>
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
            <Field>
              <FieldLabel htmlFor="nutrition-extra-quantity">{t("quantity")}</FieldLabel>
              <Input
                id="nutrition-extra-quantity"
                inputMode="decimal"
                value={quantity}
                maxLength={40}
                onChange={(event) => setQuantity(event.currentTarget.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="nutrition-extra-unit">{t("unit")}</FieldLabel>
              <NativeSelect
                id="nutrition-extra-unit"
                className="w-full"
                value={unit}
                onChange={(event) => setUnit(event.target.value as NutritionExtraUnit)}
              >
                {nutritionExtraUnits.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {value}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => change(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" tone="general">
              {t("add")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
