import type { RefObject } from "react";

import type { TrainingWorkoutStartProps } from "../../training-workout-start.types";

export type TrainingWorkoutStartDialogProps = Omit<TrainingWorkoutStartProps, "scheduledStart"> &
  Readonly<{
    restoreFocusRef: RefObject<HTMLButtonElement | null>;
    onClose: () => void;
  }>;
