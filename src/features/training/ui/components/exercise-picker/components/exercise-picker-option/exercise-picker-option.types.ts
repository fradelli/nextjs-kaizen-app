export type ExercisePickerOptionProps = Readonly<{
  label: string;
  checked: boolean;
  /** Some, not all, of what the option stands for is chosen. */
  partial?: boolean;
  onToggle: () => void;
}>;
