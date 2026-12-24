import type { TrainingActivityType } from "./training-day.types";

/**
 * Whether an activity is completed by a record made afterwards, without a timer. A mobility
 * activity needs no execution only when it has no session of the plan. When the session is
 * unknown, it counts as having one.
 */
export function supportsRetrospectiveTrainingRecord(
  type: TrainingActivityType,
  hasSession = true,
): boolean {
  return (
    type === "sport_practice" ||
    type === "specific_training" ||
    (type === "mobility" && !hasSession)
  );
}
