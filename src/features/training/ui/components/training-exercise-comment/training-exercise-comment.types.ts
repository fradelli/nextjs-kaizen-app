export type TrainingExerciseCommentProps = Readonly<{
  comment: string;
  /** Says where the note appears. */
  description?: string;
  maxLength?: number;
  disabled?: boolean;
  onSave: (comment: string) => void;
}>;
