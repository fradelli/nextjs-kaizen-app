import type { PlanListItem } from "./plan-list.types";

/** Plans whose name contains the query, ignoring case and accents; unnamed plans never match. */
export function filterPlansByName(
  plans: readonly PlanListItem[],
  query: string,
): readonly PlanListItem[] {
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
