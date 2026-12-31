export type WorkoutSetInputProps = Readonly<{
  label: string;
  value: string;
  /**
   * `decimal` accepts a comma or a point, and `target` one number or a range such as `8–12`.
   * An invalid text keeps the previous value.
   */
  kind: "integer" | "decimal" | "target";
  /** Whether the field may be left empty. */
  optional?: boolean;
  /** Shows the value without a way to change it. */
  readOnly?: boolean;
  disabled: boolean;
  /** Receives the normalized text, `""` for an empty optional field. */
  onCommit: (value: string) => void;
}>;
