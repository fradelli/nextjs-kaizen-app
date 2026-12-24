import { TrainingWorkoutOverlay } from "@/features/training/ui/components/training-workout-overlay/training-workout-overlay";
import TrainingPage from "../../page";
import { loadTrainingWorkoutDetail } from "../training-workout-detail/training-workout-detail";
import type { TrainingWorkoutDetailRouteProps } from "../training-workout-detail/training-workout-detail.types";

export default async function TrainingDetailPage(props: TrainingWorkoutDetailRouteProps) {
  const { civilDate, detail } = await loadTrainingWorkoutDetail(props);
  return (
    <>
      <TrainingPage searchParams={Promise.resolve({ date: civilDate })} />
      <TrainingWorkoutOverlay returnHref={`/workout?date=${civilDate}`}>
        {detail}
      </TrainingWorkoutOverlay>
    </>
  );
}
