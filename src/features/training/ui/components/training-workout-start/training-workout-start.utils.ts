/** Executor address of an activity; `start=1` makes the executor start its clock on arrival. */
export function trainingExecutorStartHref(activityId: string, civilDate: string): string {
  return `/workout/activity/${encodeURIComponent(activityId)}?date=${encodeURIComponent(civilDate)}&start=1`;
}
