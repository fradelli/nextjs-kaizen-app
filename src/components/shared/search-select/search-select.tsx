"use client";

import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@fradelli/ui/combobox";

import type { SearchSelectGroup, SearchSelectProps } from "./search-select.types";

/** A choice in a long list: typing narrows it, and the options stay under their groups. */
export function SearchSelect({
  id,
  groups,
  value,
  placeholder,
  emptyLabel,
  className,
  onChange,
}: SearchSelectProps) {
  return (
    <Combobox
      items={groups}
      value={value || null}
      onValueChange={(next: string | null) => onChange(next ?? "")}
    >
      <ComboboxInput id={id} placeholder={placeholder} className={className} showClear={!!value} />
      <ComboboxContent>
        <ComboboxEmpty>{emptyLabel}</ComboboxEmpty>
        <ComboboxList>
          {(group: SearchSelectGroup) => (
            <ComboboxGroup key={group.label} items={group.items}>
              <ComboboxLabel>{group.label}</ComboboxLabel>
              <ComboboxCollection>
                {(item: string) => (
                  <ComboboxItem key={item} value={item}>
                    {item}
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
