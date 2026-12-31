"use client";

import { Button } from "@fradelli/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@fradelli/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import type { EquipmentGroup } from "@/features/training/domain/catalog-equipment-groups";
import { ExercisePickerEquipment } from "../exercise-picker-equipment/exercise-picker-equipment";
import { ExercisePickerMuscles } from "../exercise-picker-muscles/exercise-picker-muscles";
import type { ExercisePickerFiltersProps } from "./exercise-picker-filters.types";

/** A panel from the bottom with one filter list; closing without "Apply" keeps the filters. */
export function ExercisePickerFilters({
  sheet,
  filters,
  result,
  restoreFocusRef,
  onApply,
  onClose,
}: ExercisePickerFiltersProps) {
  const t = useTranslations("exercisePicker");
  const [draft, setDraft] = useState(filters);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<EquipmentGroup | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const left = useRef<EquipmentGroup | null>(null);
  const equipment = sheet === "equipment";
  const searchLabel = t(equipment ? "searchEquipment" : "searchMuscles");

  // Opening a category moves to its title; going back returns to the line that opened it.
  useEffect(() => {
    if (group) {
      list.current?.scrollTo?.({ top: 0 });
      heading.current?.focus();
    } else if (left.current) {
      list.current?.querySelector<HTMLElement>(`[data-equipment-group="${left.current}"]`)?.focus();
    }
    left.current = group;
  }, [group]);

  const move = (next: EquipmentGroup | null) => {
    setQuery("");
    setGroup(next);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        // The title, not the search: a phone would open its keyboard over the list.
        initialFocus={heading}
        finalFocus={restoreFocusRef}
        className="top-auto bottom-0 flex h-[85dvh] w-full max-w-none translate-y-0 flex-col rounded-b-none sm:max-w-xl data-open:slide-in-from-bottom"
      >
        <div className="flex items-center gap-3">
          {group ? <BackButton label={t("backToGroups")} onClick={() => move(null)} /> : null}
          <DialogTitle ref={heading} tabIndex={-1} className="fd-focus-managed outline-none">
            {group ? t(`equipmentGroups.${group}`) : t(sheet)}
          </DialogTitle>
        </div>
        <InputGroup className="shrink-0">
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            placeholder={searchLabel}
            aria-label={searchLabel}
            autoComplete="off"
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </InputGroup>
        <div
          ref={list}
          className="-mx-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4"
        >
          {equipment ? (
            <div role="group" aria-label={t("equipment")}>
              <ExercisePickerEquipment
                equipment={result.equipment}
                chosen={draft.equipmentIds}
                query={query}
                group={group}
                onChange={(equipmentIds) => setDraft({ ...draft, equipmentIds })}
                onOpenGroup={move}
              />
            </div>
          ) : (
            <ExercisePickerMuscles
              result={result}
              filters={draft}
              query={query}
              onChange={(change) => setDraft({ ...draft, ...change })}
            />
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="button" tone="general" onClick={() => onApply(draft)}>
            {t("apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
