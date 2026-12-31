import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type { TrainingActivityExecutionDraft } from "../../hooks/use-training-activity-draft/use-training-activity-draft.types";
import type { regions } from "./workout-muscle-atlas.constants";

export type AtlasProps = {
  session: TrainingDaySessionDto;
  draft: Pick<TrainingActivityExecutionDraft, "exercises">;
};
export type Muscle = keyof typeof regions;
export type MuscleScore = { muscle: Muscle; direct: number; assisted: number; score: number };
