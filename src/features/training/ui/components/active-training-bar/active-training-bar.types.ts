import type { WorkoutActions } from "../../training-action.types";

export type ActiveTrainingBarProps = Readonly<{
  /** Ends the workout on the server too, when the person discards it here. */
  runAction: WorkoutActions["run"];
}>;
