"use client";

import { Field, FieldDescription, FieldError, FieldLabel } from "@fradelli/ui/field";
import { useId } from "react";
import { useFormContext, useFormState, type FieldValues } from "react-hook-form";

import type { FormFieldProps } from "./form-field.types";

/** One field of a React Hook Form form: label, control, help, and the error of the field. */
export function FormField<Values extends FieldValues>({
  name,
  label,
  help,
  className,
  children,
}: FormFieldProps<Values>) {
  const { getFieldState } = useFormContext<Values>();
  const { invalid, error } = getFieldState(name, useFormState<Values>({ name }));
  const id = useId();
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error?.message ? `${id}-error` : undefined;
  return (
    <Field data-invalid={invalid || undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({
        id,
        "aria-invalid": invalid || undefined,
        "aria-describedby": [helpId, errorId].filter(Boolean).join(" ") || undefined,
      })}
      {help ? <FieldDescription id={helpId}>{help}</FieldDescription> : null}
      {/* The focus is already in another field when the error of the one just left appears. */}
      {errorId ? (
        <FieldError id={errorId} role="alert">
          {error?.message}
        </FieldError>
      ) : null}
    </Field>
  );
}
