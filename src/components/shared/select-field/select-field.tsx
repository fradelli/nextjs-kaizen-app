"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fradelli/ui/select";

import type { SelectFieldProps } from "./select-field.types";

/** A choice among a few values, in the list of the design system instead of the browser. */
export function SelectField({
  id,
  options,
  value,
  defaultValue,
  name,
  disabled,
  className,
  onChange,
}: SelectFieldProps) {
  return (
    <Select
      items={options}
      value={value}
      defaultValue={defaultValue}
      name={name}
      disabled={disabled}
      onValueChange={(next) => onChange?.(String(next ?? ""))}
    >
      <SelectTrigger id={id} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
