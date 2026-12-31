/** The training page, which lists the workouts of the active plan. */
export const TRAINING_PAGE_HREF = "/training";
/** Query parameter of the workout page that says which page opened it. */
export const TRAINING_WORKOUT_ORIGIN_PARAM = "from";

/** The pages that open a workout: its plan, or the training page. */
export type TrainingWorkoutOrigin = "plan" | "training";

/**
 * The page that opened the workout. The value comes from the address, so it only selects a known
 * origin and is never used as an address; anything else, or a repeated value, means the plan.
 */
export function readTrainingWorkoutOrigin(
  value: string | readonly string[] | undefined,
): TrainingWorkoutOrigin {
  return value === "training" ? "training" : "plan";
}

/** The page of a plan workout, keeping where it was opened from. */
export function trainingPlanWorkoutHref(
  planVersionId: string,
  sessionId: string,
  origin: TrainingWorkoutOrigin,
): string {
  const href = `/programs/${encodeURIComponent(planVersionId)}?workout=${encodeURIComponent(sessionId)}`;
  return origin === "plan" ? href : `${href}&${TRAINING_WORKOUT_ORIGIN_PARAM}=${origin}`;
}
