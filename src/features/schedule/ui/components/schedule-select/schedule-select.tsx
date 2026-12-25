"use client";
import { NativeSelect, NativeSelectOption } from "@fradelli/ui/native-select";

export type SelectOption<Value extends string> = { value: Value; label: string };

/** A choice among a few values with the native picker, like every other choice in the app. */
export function ScheduleSelect<Value extends string>({
  label,
  value,
  onChange,
  items,
  disabled = false,
}: {
  label: string;
  value: Value;
  onChange: (value: Value) => void;
  items: readonly SelectOption<Value>[];
  disabled?: boolean;
}) {
  return (
    <NativeSelect
      aria-label={label}
      className="w-full min-w-0"
      value={value}
      disabled={disabled}
      onChange={(event) => {
        const item = items.find((option) => option.value === event.target.value);
        if (item) onChange(item.value);
      }}
    >
      {items.map((item) => (
        <NativeSelectOption key={item.value} value={item.value}>
          {item.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
