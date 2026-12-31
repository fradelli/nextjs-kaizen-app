"use client";

import { Checkbox } from "@fradelli/ui/checkbox";
import { Field, FieldLabel } from "@fradelli/ui/field";
import Image from "next/image";
import { useId } from "react";

import type { ExercisePickerOptionProps } from "./exercise-picker-option.types";

/** One line of a filter list; the whole line toggles it. */
export function ExercisePickerOption({
  label,
  thumbnail,
  checked,
  partial = false,
  onToggle,
}: ExercisePickerOptionProps) {
  const id = useId();
  return (
    <Field orientation="horizontal" className="min-h-11 items-center border-b border-border">
      <FieldLabel
        htmlFor={id}
        className={thumbnail ? "flex-1 items-center self-stretch py-1" : "flex-1 self-stretch"}
      >
        {thumbnail ? (
          <Image
            key={thumbnail}
            src={thumbnail}
            alt=""
            width={48}
            height={48}
            unoptimized
            className="size-12 shrink-0 rounded-md"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        ) : null}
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
