"use client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fradelli/ui/select";

export type SelectOption<Value extends string> = { value: Value; label: string };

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
    <Select
      value={value}
      onValueChange={(next) => {
        const item = items.find((option) => option.value === next);
        if (item) onChange(item.value);
      }}
      items={items}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
