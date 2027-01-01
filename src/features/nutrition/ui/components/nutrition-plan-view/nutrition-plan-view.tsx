import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { BackButton } from "@/components/shared/back-button/back-button";
import { PageHeader, PageTitle } from "@/components/shared/page-header/page-header";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { standardNutritionMeals } from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import type { NutritionPlanItem } from "@/features/nutrition/domain/nutrition-plan-composition.types";
import type { NutritionPlanViewProps } from "./nutrition-plan-view.types";

/** A plan as it reads: each day type with its meals and options, the default option first. */
export function NutritionPlanView({ plan }: NutritionPlanViewProps) {
  const t = useTranslations("nutritionPlans");
  const { composition } = plan;
  const meals = new Map(composition.meals.map((meal) => [meal.id, meal]));
  type MessageKey = Parameters<typeof t>[0];
  // A standard meal reads in the language of the screen; any other keeps its stored name.
  const mealName = (id: string, label: string) =>
    standardNutritionMeals.some((meal) => meal.id === id && meal.label === label)
      ? t(`standardMeals.${id}` as MessageKey)
      : label;
  const itemText = (item: NutritionPlanItem) =>
    [item.quantity, item.unit, item.food].filter(Boolean).join(" ");
  return (
    <PageLayout aria-labelledby="nutrition-plan-title">
      <PageHeader
        back={<BackButton href="/programs/nutrition" label={t("backToPlans")} />}
        title={
          <PageTitle id="nutrition-plan-title">{composition.name || t("unnamedPlan")}</PageTitle>
        }
        titleExtras={plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
        description={plan.imported ? t("imported") : t("written")}
        actions={
          <Button variant="ghost" size="icon" asChild>
            <ControlTooltip label={t("edit")}>
              <Link
                href={`/programs/nutrition/${encodeURIComponent(plan.planVersionId)}/edit`}
                aria-label={t("edit")}
              >
                <Pencil aria-hidden />
              </Link>
            </ControlTooltip>
          </Button>
        }
      />
      {composition.dayTypes.length === 0 ? (
        <p className="fd-text-interface text-muted-foreground">{t("noDayTypes")}</p>
      ) : (
        composition.dayTypes.map((dayType) => (
          <Card key={dayType.id} className="border-l-4 border-l-category-green">
            <CardHeader>
              <CardTitle>
                <h2>{dayType.label}</h2>
              </CardTitle>
              {dayType.minimumKcal !== null && dayType.maximumKcal !== null ? (
                <p className="fd-text-interface text-muted-foreground">
                  {t("energyRange", { minimum: dayType.minimumKcal, maximum: dayType.maximumKcal })}
                </p>
              ) : null}
              {dayType.note ? (
                <p className="fd-text-interface text-muted-foreground">{dayType.note}</p>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {dayType.mealIds.length === 0 ? (
                <p className="fd-text-interface text-muted-foreground">{t("noMeals")}</p>
              ) : (
                dayType.mealIds.map((mealId) => {
                  const meal = meals.get(mealId);
                  if (!meal) return null;
                  return (
                    <section key={meal.id} className="flex flex-col gap-1">
                      <h3 className="font-medium">
                        {mealName(meal.id, meal.label)}
                        {meal.defaultTime ? ` · ${meal.defaultTime}` : ""}
                        {meal.required ? "" : ` (${t("optional")})`}
                      </h3>
                      {meal.note ? (
                        <p className="fd-text-interface text-muted-foreground">{meal.note}</p>
                      ) : null}
                      <ul className="m-0 flex list-none flex-col gap-1 p-0">
                        {meal.options.map((option, index) => (
                          <li key={option.id} className="fd-text-interface">
                            <strong>{option.label}</strong>
                            {index === 0 ? (
                              <Badge variant="success" className="ms-2">
                                {t("default")}
                              </Badge>
                            ) : null}
                            {": "}
                            {option.items.length
                              ? option.items.map(itemText).join(", ")
                              : t("noItems")}
                            {option.note ? (
                              <span className="text-muted-foreground"> · {option.note}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })
              )}
            </CardContent>
          </Card>
        ))
      )}
    </PageLayout>
  );
}
