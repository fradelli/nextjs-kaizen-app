import { loadTrainingWorkoutDetail } from "@/app/workout/activity/training-workout-detail/training-workout-detail";
import type { TrainingWorkoutDetailRouteProps } from "@/app/workout/activity/training-workout-detail/training-workout-detail.types";
import { TrainingWorkoutOverlay } from "@/features/training/ui/components/training-workout-overlay/training-workout-overlay";

export default async function InterceptedWorkout(props: TrainingWorkoutDetailRouteProps) {
  const { detail } = await loadTrainingWorkoutDetail(props);
  return <TrainingWorkoutOverlay>{detail}</TrainingWorkoutOverlay>;
}
