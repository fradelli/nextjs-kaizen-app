import { queryNutritionDay } from "@/features/nutrition/data/nutrition-day-queries";
import { NutritionDayPage } from "@/features/nutrition/ui/components/nutrition-day-page/nutrition-day-page";
import { chooseNutritionDayTypeAction, recordNutritionMealAction } from "./nutrition-day-actions";

type NutritionPageProps = Readonly<{
  searchParams: Promise<Readonly<{ date?: string | readonly string[] }>>;
}>;

export default async function NutritionPage({ searchParams }: NutritionPageProps) {
  const { date } = await searchParams;
  const day = await queryNutritionDay(typeof date === "string" ? date : null);
  return (
    <NutritionDayPage
      day={day}
      actions={{
        chooseDayType: chooseNutritionDayTypeAction,
        recordMeal: recordNutritionMealAction,
      }}
    />
  );
}
