import { Button } from "@fradelli/ui/button";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { NutritionDayHeader } from "./components/nutrition-day-header/nutrition-day-header";
import { NutritionDayTypeChoice } from "./components/nutrition-day-type-choice/nutrition-day-type-choice";
import { NutritionMealCard } from "./components/nutrition-meal-card/nutrition-meal-card";
import type { NutritionDayPageProps } from "./nutrition-day-page.types";

/** The diet of one day: the active plan's meals for the chosen day type. */
export function NutritionDayPage({ day, actions }: NutritionDayPageProps) {
  const t = useTranslations("nutrition");
  if (day.status === "no_plan")
    return (
      <PageLayout aria-labelledby="nutrition-day-title">
        <h1 id="nutrition-day-title" className="sr-only">
          {t("pageTitle")}
        </h1>
        <PageState
          titleId="nutrition-day-empty"
          title={t("noPlanTitle")}
          description={t("noPlanDescription")}
          actions={
            <Button asChild>
              <Link href="/programs/nutrition">{t("choosePlan")}</Link>
            </Button>
          }
        />
      </PageLayout>
    );

  return (
    <PageLayout aria-labelledby="nutrition-day-title">
      <NutritionDayHeader
        titleId="nutrition-day-title"
        planName={day.plan.name}
        civilDate={day.civilDate}
        today={day.today}
      />
      <NutritionDayTypeChoice
        key={`${day.civilDate}-${day.assignment?.revision ?? "new"}`}
        civilDate={day.civilDate}
        dayTypes={day.dayTypes}
        chosen={day.dayType?.dayTypeDefinitionId ?? null}
        revision={day.assignment?.revision ?? null}
        frozen={day.assignment?.frozen ?? false}
        action={actions.chooseDayType}
      />
      {day.meals.length > 0 ? (
        <div className="flex flex-col gap-3">
          {day.meals.map((meal) => (
            // A new date or version opens every card again on its default option.
            <NutritionMealCard
              key={`${day.civilDate}-${day.plan.planVersionId}-${meal.mealDefinitionId}-${meal.execution?.revision ?? "new"}`}
              civilDate={day.civilDate}
              planVersionId={day.plan.planVersionId}
              meal={meal}
              record={actions.recordMeal}
            />
          ))}
        </div>
      ) : null}
    </PageLayout>
  );
}
