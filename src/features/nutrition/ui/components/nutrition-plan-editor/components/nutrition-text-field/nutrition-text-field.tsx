"use client";

import { Field, FieldError, FieldLabel } from "@fradelli/ui/field";
import { Input } from "@fradelli/ui/input";

import type { NutritionTextFieldProps } from "./nutrition-text-field.types";

/** The input ID of an error key, so the editor can move focus to the first error. */
export function nutritionFieldId(fieldKey: string): string {
  return `nutrition-${fieldKey.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

export function NutritionTextField({
  fieldKey,
  label,
  value,
  onChange,
  error,
  inputMode,
  placeholder,
  maxLength,
  className,
}: NutritionTextFieldProps) {
  const id = nutritionFieldId(fieldKey);
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </Field>
  );
}
