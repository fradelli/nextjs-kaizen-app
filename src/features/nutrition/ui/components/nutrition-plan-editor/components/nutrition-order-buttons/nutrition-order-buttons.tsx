"use client";

import { Button } from "@fradelli/ui/button";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import type { NutritionOrderButtonsProps } from "./nutrition-order-buttons.types";

/** Move up, move down, and remove, for a day type, meal, or option. */
export function NutritionOrderButtons({
  name,
  index,
  count,
  onMove,
  onRemove,
}: NutritionOrderButtonsProps) {
  const t = useTranslations("nutritionPlans");
  const controls = [
    {
      key: "up",
      label: t("moveUp", { name }),
      icon: <ArrowUp aria-hidden />,
      disabled: index === 0,
      run: () => onMove(-1),
    },
    {
      key: "down",
      label: t("moveDown", { name }),
      icon: <ArrowDown aria-hidden />,
      disabled: index === count - 1,
      run: () => onMove(1),
    },
    {
      key: "remove",
      label: t("remove", { name }),
      icon: <Trash2 aria-hidden />,
      disabled: false,
      run: onRemove,
    },
  ];
  return (
    <div className="flex shrink-0 gap-1">
      {controls.map((control) => (
        <ControlTooltip key={control.key} label={control.label}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={control.label}
            disabled={control.disabled}
            onClick={control.run}
          >
            {control.icon}
          </Button>
        </ControlTooltip>
      ))}
    </div>
  );
}
