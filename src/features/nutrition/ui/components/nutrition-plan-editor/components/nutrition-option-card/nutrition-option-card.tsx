"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { emptyItem } from "../../nutrition-plan-editor.utils";
import { NutritionOrderButtons } from "../nutrition-order-buttons/nutrition-order-buttons";
import { NutritionTextField } from "../nutrition-text-field/nutrition-text-field";
import type { NutritionOptionCardProps } from "./nutrition-option-card.types";

/** One option of a meal: its foods with quantity and unit. The first option is the default. */
export function NutritionOptionCard({
  option,
  index,
  count,
  error,
  onChange,
  onMove,
  onRemove,
}: NutritionOptionCardProps) {
  const t = useTranslations("nutritionPlans");
  const title = option.label.trim() || t("option", { position: index + 1 });
  const setItem = (position: number, change: Partial<(typeof option.items)[number]>) =>
    onChange({
      ...option,
      items: option.items.map((item, at) => (at === position ? { ...item, ...change } : item)),
    });
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-medium">
          {t("option", { position: index + 1 })}
          {index === 0 ? <Badge variant="success">{t("default")}</Badge> : null}
        </p>
        <NutritionOrderButtons
          name={title}
          index={index}
          count={count}
          onMove={onMove}
          onRemove={onRemove}
        />
      </div>
      <NutritionTextField
        fieldKey={`${option.id}:label`}
        label={t("optionName")}
        value={option.label}
        error={error(`${option.id}:label`)}
        onChange={(label) => onChange({ ...option, label })}
      />
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {option.items.map((item, position) => {
          const food = item.food.trim() || t("food");
          return (
            <li
              key={item.key}
              className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]"
            >
              <NutritionTextField
                className="col-span-2 sm:col-span-1"
                fieldKey={`${option.id}:items.${position}.food`}
                label={t("food")}
                value={item.food}
                error={error(`${option.id}:items.${position}.food`)}
                onChange={(value) => setItem(position, { food: value })}
              />
              <NutritionTextField
                fieldKey={`${option.id}:items.${position}.quantity`}
                label={t("quantity")}
                value={item.quantity}
                error={error(`${option.id}:items.${position}.quantity`)}
                onChange={(value) => setItem(position, { quantity: value })}
              />
              <NutritionTextField
                fieldKey={`${option.id}:items.${position}.unit`}
                label={t("unit")}
                value={item.unit}
                error={error(`${option.id}:items.${position}.unit`)}
                onChange={(value) => setItem(position, { unit: value })}
              />
              <ControlTooltip label={t("remove", { name: food })}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("remove", { name: food })}
                  onClick={() =>
                    onChange({ ...option, items: option.items.filter((_, at) => at !== position) })
                  }
                >
                  <X aria-hidden />
                </Button>
              </ControlTooltip>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => onChange({ ...option, items: [...option.items, emptyItem()] })}
      >
        <Plus aria-hidden />
        {t("addFood")}
      </Button>
      <NutritionTextField
        fieldKey={`${option.id}:note`}
        label={t("note")}
        value={option.note}
        error={error(`${option.id}:note`)}
        onChange={(note) => onChange({ ...option, note })}
      />
    </section>
  );
}
