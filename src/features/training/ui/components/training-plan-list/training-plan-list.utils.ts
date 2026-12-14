import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";

/** Plans whose name contains the query, ignoring case and accents; unnamed plans never match. */
export function filterTrainingPlansByName(
  plans: readonly TrainingPlanListItemDto[],
  query: string,
): readonly TrainingPlanListItemDto[] {
  const needle = normalizeForSearch(query);
  if (!needle) return plans;
  return plans.filter((plan) => plan.name && normalizeForSearch(plan.name).includes(needle));
}

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();
}
