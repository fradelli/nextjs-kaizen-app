"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Pencil, Salad, Star } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { LinkCard } from "@/components/shared/link-card/link-card";
import { Marker } from "@/components/shared/marker/marker";
import type { NutritionPlanCardProps } from "./nutrition-plan-card.types";

/** One plan of the list, with "Tornar ativo" and "Editar" in view instead of a menu. */
export function NutritionPlanCard({ plan, onActivate }: NutritionPlanCardProps) {
  const t = useTranslations("nutritionPlans");
  const name = plan.name || t("unnamedPlan");
  const href = `/plans/nutrition/${encodeURIComponent(plan.planVersionId)}`;
  return (
    <LinkCard
      href={href}
      title={plan.name || null}
      titleExtras={plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
      marker={<Marker>{plan.active ? <Star /> : <Salad />}</Marker>}
      description={t("summary", { dayTypes: plan.dayTypeCount, meals: plan.mealCount })}
      menu={
        <div className="relative z-10 flex flex-wrap justify-end gap-1">
          {plan.active ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t("activatePlan", { name })}
              onClick={(event) => onActivate(event.currentTarget)}
            >
              {t("makeActive")}
            </Button>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link href={`${href}/edit`} aria-label={t("editPlan", { name })}>
              <Pencil aria-hidden />
              {t("edit")}
            </Link>
          </Button>
        </div>
      }
    />
  );
}
