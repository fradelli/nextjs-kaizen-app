import type { FieldPath, FieldValues } from "react-hook-form";

export type FormErrorSummaryProps<Values extends FieldValues> = Readonly<{
  /** The fields of the form in screen order, with the place that each error names. */
  fields: readonly Readonly<{ name: FieldPath<Values>; label: string }>[];
}>;
