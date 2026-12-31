"use client";

import { Checkbox } from "@fradelli/ui/checkbox";
import { Field, FieldLabel } from "@fradelli/ui/field";
import { useId } from "react";

import type { ExercisePickerOptionProps } from "./exercise-picker-option.types";

/** One line of a filter list; the whole line toggles it. */
export function ExercisePickerOption({
  label,
  checked,
  partial = false,
  onToggle,
}: ExercisePickerOptionProps) {
  const id = useId();
  return (
    <Field orientation="horizontal" className="min-h-11 items-center border-b border-border">
      <FieldLabel htmlFor={id} className="flex-1 self-stretch">
        {label}
      </FieldLabel>
      <Checkbox
        id={id}
        checked={checked}
        indeterminate={partial && !checked}
        onCheckedChange={onToggle}
      />
    </Field>
  );
}
