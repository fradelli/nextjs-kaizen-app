export type ExercisePickerOptionProps = Readonly<{
  label: string;
  thumbnail?: string | undefined;
  checked: boolean;
  /** Some, not all, of what the option stands for is chosen. */
  partial?: boolean;
  onToggle: () => void;
}>;
