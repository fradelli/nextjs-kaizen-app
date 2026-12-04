import type { Ref } from "react";
import type { TrainingActivityDto } from "@/features/training/application/training-dto";

export type TrainingCompletionCheckboxProps = Readonly<{
  ref?: Ref<HTMLElement>;
  civilDate: string;
  activity: Pick<TrainingActivityDto, "name" | "status" | "plannedStartTime">;
  disabled?: boolean;
  onRequestCompletion: () => void;
}>;
