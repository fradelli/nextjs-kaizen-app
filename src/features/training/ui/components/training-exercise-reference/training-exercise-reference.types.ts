import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";

export type TrainingExerciseReferenceProps = Readonly<{
  exercise: Pick<
    TrainingDayExerciseDto,
    "notes" | "instructions" | "cues" | "risks" | "history" | "loadApplicable" | "loadUnit"
  >;
}>;
