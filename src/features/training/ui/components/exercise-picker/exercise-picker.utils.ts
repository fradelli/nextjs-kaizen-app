import type { CatalogOption, CatalogSearch } from "@/features/training/application/catalog.types";
import {
  frequentExerciseIds,
  type ExercisePickerPreferences,
} from "@/features/training/application/exercise-picker-preferences";
import type { CatalogEquipment } from "@/features/training/domain/catalog.types";
import {
  equipmentGroups,
  equipmentPlace,
  machineSections,
  type EquipmentGroup,
  type MachineSection,
} from "@/features/training/domain/catalog-equipment-groups";
import type { PickerFilters, PickerTab } from "./exercise-picker.types";

export const PAGE_SIZE = 50;

export const noFilters: PickerFilters = {
  query: "",
  equipmentIds: [],
  groups: [],
  muscle: "",
  portion: "",
  role: "",
  environmentId: "",
  showAll: false,
};

/** Adds or removes one option, keeping the order of selection. In single mode it replaces. */
export function toggleSelection(
  selection: readonly CatalogOption[],
  option: CatalogOption,
  single: boolean,
): readonly CatalogOption[] {
  const selected = selection.some((item) => item.exerciseId === option.exerciseId);
  if (selected) return selection.filter((item) => item.exerciseId !== option.exerciseId);
  return single ? [option] : [...selection, option];
}

export const tabIds = (tab: PickerTab, preferences: ExercisePickerPreferences): string[] | null => {
  if (tab === "recent") return preferences.recent;
  if (tab === "frequent") return frequentExerciseIds(preferences);
  if (tab === "favorites") return preferences.favorites;
  return null;
};

/** Builds the server query for the current tab, filters, and page; empty values are omitted. */
export function buildSearch(
  tab: PickerTab,
  filters: PickerFilters,
  preferences: ExercisePickerPreferences,
  offset: number,
): CatalogSearch {
  const environment = filters.showAll
    ? undefined
    : preferences.environments.find((item) => item.id === filters.environmentId);
  const ids = tabIds(tab, preferences);
  const search: CatalogSearch = { offset, limit: PAGE_SIZE };
  if (ids) search.ids = ids;
  if (filters.query.trim()) search.query = filters.query.trim();
  if (filters.equipmentIds.length) search.equipmentIds = [...filters.equipmentIds];
  if (filters.groups.length) search.groups = [...filters.groups];
  if (filters.muscle) search.muscle = filters.muscle;
  if (filters.portion) search.portion = filters.portion;
  if (filters.role) search.role = filters.role;
  if (environment) search.availableEquipmentIds = [...environment.equipmentIds];
  return search;
}

export const toggleValue = (list: readonly string[], value: string): string[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/** The filter value of the exercises that need no equipment. */
export const NO_EQUIPMENT = "none";

export type EquipmentCategory = Readonly<{
  group: EquipmentGroup;
  items: readonly CatalogEquipment[];
  /** Only the machines have sections. */
  sections: readonly Readonly<{ section: MachineSection; items: readonly CatalogEquipment[] }>[];
}>;

/** The equipment under its categories, without the empty ones. */
export function categorizeEquipment(equipment: readonly CatalogEquipment[]): EquipmentCategory[] {
  return equipmentGroups
    .map((group) => {
      const items = equipment.filter((item) => equipmentPlace(item.id).group === group);
      return {
        group,
        items,
        sections: machineSections
          .map((section) => ({
            section,
            items: items.filter((item) => {
              const place = equipmentPlace(item.id);
              return "section" in place && place.section === section;
            }),
          }))
          .filter((entry) => entry.items.length > 0),
      };
    })
    .filter((category) => category.items.length > 0);
}

/** Chooses every value, or clears them when all were chosen already. */
export function toggleAll(list: readonly string[], values: readonly string[]): string[] {
  const rest = list.filter((item) => !values.includes(item));
  return values.every((value) => list.includes(value)) ? rest : [...rest, ...values];
}

/** The chosen equipment, with a whole category as one entry instead of dozens. */
export function summarizeEquipment(
  chosen: readonly string[],
  equipment: readonly CatalogEquipment[],
): Readonly<{ whole: readonly EquipmentCategory[]; single: readonly string[] }> {
  const whole = categorizeEquipment(equipment).filter(
    ({ items }) => items.length > 1 && items.every((item) => chosen.includes(item.id)),
  );
  const covered = new Set(whole.flatMap(({ items }) => items.map((item) => item.id)));
  return { whole, single: chosen.filter((id) => !covered.has(id)) };
}
