type OrderedPlan = Readonly<{
  planId: string;
  active: boolean;
  /** Missing while the person never ordered the program. */
  position?: number;
  createdAt?: number;
}>;

/**
 * The order of every program list: the main one, the ones never ordered from the newest, and then
 * the others as the person left them. So a new program shows right below the main one.
 */
export function comparePlansForList(left: OrderedPlan, right: OrderedPlan): number {
  return (
    Number(right.active) - Number(left.active) ||
    (left.position ?? -1) - (right.position ?? -1) ||
    (right.createdAt ?? 0) - (left.createdAt ?? 0) ||
    right.planId.localeCompare(left.planId)
  );
}

/** The most programs one order can have. */
export const planOrderLimit = 500;
