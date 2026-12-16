import { trainingDurationStyles } from "./training-duration.styles";
import type { TrainingDurationProps } from "./training-duration.types";
import { formatTrainingDuration } from "./training-duration.utils";

/** The workout clock as every screen shows it: fixed-width digits in the information color. */
export function TrainingDuration({ seconds, label }: TrainingDurationProps) {
  return (
    <time aria-label={label} className={trainingDurationStyles.root}>
      {formatTrainingDuration(seconds)}
    </time>
  );
}
