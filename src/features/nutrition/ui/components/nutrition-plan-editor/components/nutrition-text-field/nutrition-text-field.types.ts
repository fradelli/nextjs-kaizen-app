export type NutritionTextFieldProps = Readonly<{
  /** The error key, such as `plan:name`; it also names the input. */
  fieldKey: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Message of the error, already translated. */
  error?: string | null;
  inputMode?: "numeric" | "text";
  placeholder?: string;
  maxLength?: number;
  className?: string;
}>;
