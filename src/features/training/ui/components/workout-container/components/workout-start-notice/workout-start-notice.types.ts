import type { WorkoutStartIssue } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";

export type WorkoutStartNoticeProps = Readonly<{
  issue: WorkoutStartIssue;
  /** Sends the start again; `acceptProgram` uses the program as it is now. */
  onRetry: (acceptProgram?: boolean) => void;
  onDiscard: () => void;
}>;
