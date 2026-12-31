import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type { TrainingFormAction } from "@/features/training/ui/training-action.types";
import type { TrainingActivityExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";

type PreparedCompletion = Readonly<{
  draft: TrainingActivityExecutionDraft;
  completionRequestedAt: string;
}> | null;

export type TrainingActivityControlsProps = Readonly<{
  showLabel?: boolean;
  civilDate: string;
  executionStorageError?: boolean;
  activity: TrainingActivityDto;
  action: TrainingFormAction;
  draft?: TrainingActivityExecutionDraft | null;
  onStart?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  /** Ends the clock. A workout the server has not recorded yet answers after it does. */
  onPrepareCompletion?: () => PreparedCompletion | Promise<PreparedCompletion>;
  onFinalized?: () => void;
  ready?: boolean;
  /** The page does not know yet what the server has: a start keeps its place, a correction waits. */
  loading?: boolean;
}>;
