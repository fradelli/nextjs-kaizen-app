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

/** The plans in the order the person just made; one the order does not know keeps the front. */
export function sortPlansByOrder(
  plans: readonly PlanListItem[],
  order: readonly string[] | null,
): readonly PlanListItem[] {
  if (!order) return plans;
  return plans.toSorted((left, right) => order.indexOf(left.planId) - order.indexOf(right.planId));
}

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();
}
