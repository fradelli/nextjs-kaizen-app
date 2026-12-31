"use client";
import { NativeSelect, NativeSelectOption } from "@fradelli/ui/native-select";
import type { FieldPath, FieldValues, UseFormRegisterReturn } from "react-hook-form";
import { FormField } from "@/components/shared/form-field/form-field";
import type { SelectOption } from "../schedule-select/schedule-select";

/** A choice among a few values, with the native picker, as a field of a form. */
export function ScheduleSelectField<Values extends FieldValues>({
  label,
  items,
  registration,
}: {
  label: string;
  items: readonly SelectOption<string>[];
  registration: UseFormRegisterReturn<FieldPath<Values>>;
}) {
  return (
    <FormField<Values> name={registration.name} label={label}>
      {(control) => (
        <NativeSelect className="w-full min-w-0" {...control} {...registration}>
          {items.map((item) => (
            <NativeSelectOption key={item.value} value={item.value}>
              {item.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
}
