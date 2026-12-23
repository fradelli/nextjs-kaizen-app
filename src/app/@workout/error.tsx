"use client";

import { TrainingDayUnexpectedError } from "@/features/training/ui/components/training-day-unexpected-error/training-day-unexpected-error";
import { TrainingWorkoutOverlay } from "@/features/training/ui/components/training-workout-overlay/training-workout-overlay";

export default function InterceptedWorkoutError({
  error,
  retry,
}: Readonly<{ error: Error & { digest?: string }; retry: () => void }>) {
  return (
    <TrainingWorkoutOverlay>
      <TrainingDayUnexpectedError error={error} reset={retry} />
    </TrainingWorkoutOverlay>
  );
}
