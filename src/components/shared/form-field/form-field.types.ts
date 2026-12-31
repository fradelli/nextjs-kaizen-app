import type { ReactNode } from "react";
import type { FieldPath, FieldValues } from "react-hook-form";

/** What the control needs to belong to its label, help, and error. */
export type FormFieldControl = Readonly<{
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}>;

export type FormFieldProps<Values extends FieldValues> = Readonly<{
  name: FieldPath<Values>;
  label: ReactNode;
  help?: ReactNode;
  className?: string;
  /** Renders the control. Spread the received props on it, beside those of `register`. */
  children: (control: FormFieldControl) => ReactNode;
}>;
