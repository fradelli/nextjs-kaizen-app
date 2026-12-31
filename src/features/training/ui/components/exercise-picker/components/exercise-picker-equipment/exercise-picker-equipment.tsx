"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import type { CatalogEquipment } from "@/features/training/domain/catalog.types";
import { normalize } from "@/features/training/domain/catalog-search";
import { equipmentThumbnail } from "@/features/training/ui/lib/equipment-thumbnails";
import {
  categorizeEquipment,
  NO_EQUIPMENT,
  toggleAll,
  toggleValue,
} from "../../exercise-picker.utils";
import { ExercisePickerOption } from "../exercise-picker-option/exercise-picker-option";
import type { ExercisePickerEquipmentProps } from "./exercise-picker-equipment.types";

const headingClass = "pt-4 pb-1 fd-text-interface text-muted-foreground";

/**
 * The equipment by category: first the categories, then the items of the open one. Typing skips
 * the categories and lists what matches, still under the name of its category.
 */
export function ExercisePickerEquipment({
  equipment,
  chosen,
  query,
  group,
  onChange,
  onOpenGroup,
}: ExercisePickerEquipmentProps) {
  const t = useTranslations("exercisePicker");
  const categories = categorizeEquipment(equipment);
  const text = normalize(query);
  const matches = (name: string) => normalize(name).includes(text);

  const option = (item: CatalogEquipment) => (
    <ExercisePickerOption
      key={item.id}
      label={item.name}
      thumbnail={equipmentThumbnail(item.id)}
      checked={chosen.includes(item.id)}
      onToggle={() => onChange(toggleValue(chosen, item.id))}
    />
  );
  const section = (key: string, title: string, items: readonly CatalogEquipment[]) => (
    <section key={key} aria-label={title}>
      <h3 className={headingClass}>{title}</h3>
      {items.map(option)}
    </section>
  );
  const none = (
    <ExercisePickerOption
      key={NO_EQUIPMENT}
      label={t("noEquipment")}
      checked={chosen.includes(NO_EQUIPMENT)}
      onToggle={() => onChange(toggleValue(chosen, NO_EQUIPMENT))}
    />
  );
  const empty = (
    <p role="status" className="py-4 fd-text-interface text-muted-foreground">
      {t("noOption")}
    </p>
  );

  const open = categories.find((category) => category.group === group);
  if (open) {
    if (text) {
      const found = open.items.filter((item) => matches(item.name));
      return found.length ? found.map(option) : empty;
    }
    const ids = open.items.map((item) => item.id);
    return (
      <>
        <ExercisePickerOption
          label={t("allOf", { name: t(`equipmentGroups.${open.group}`) })}
          checked={ids.every((id) => chosen.includes(id))}
          partial={ids.some((id) => chosen.includes(id))}
          onToggle={() => onChange(toggleAll(chosen, ids))}
        />
        {open.sections.length
          ? open.sections.map((entry) =>
              section(entry.section, t(`machineSections.${entry.section}`), entry.items),
            )
          : open.items.map(option)}
      </>
    );
  }

  if (text) {
    // A category name lists the whole category: "máquina" also finds the leg press.
    const found = categories
      .map(({ group: key, items }) => {
        const title = t(`equipmentGroups.${key}`);
        return {
          key,
          title,
          items: matches(title) ? items : items.filter((item) => matches(item.name)),
        };
      })
      .filter((entry) => entry.items.length > 0);
    const noneFound = matches(t("noEquipment"));
    if (!found.length && !noneFound) return empty;
    return (
      <>
        {noneFound ? none : null}
        {found.map((entry) => section(entry.key, entry.title, entry.items))}
      </>
    );
  }

  return (
    <>
      <ExercisePickerOption
        label={t("allEquipment")}
        checked={!chosen.length}
        onToggle={() => onChange([])}
      />
      {none}
      <ul className="m-0 list-none p-0">
        {categories.map(({ group: key, items }) => {
          const selected = items.filter((item) => chosen.includes(item.id)).length;
          return (
            <li key={key} className="border-b border-border">
              <button
                type="button"
                data-equipment-group={key}
                className="flex min-h-11 w-full items-center gap-2 text-left fd-text-interface hover:bg-surface-interactive"
                aria-label={`${t("openGroup", { name: t(`equipmentGroups.${key}`) })}, ${t("groupCount", { selected, total: items.length })}`}
                onClick={() => onOpenGroup(key)}
              >
                <span className="flex-1 font-medium">{t(`equipmentGroups.${key}`)}</span>
                <span className={selected ? "text-category-purple" : "text-muted-foreground"}>
                  {t("groupCount", { selected, total: items.length })}
                </span>
                <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
