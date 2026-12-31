import type { CatalogEquipment, CatalogOption, CatalogSearch } from "./catalog.types";

/** Text without accents, case, or word separators, for matching what a person types. */
export const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[_-]/g, " ").trim();
const sorted = (items: string[]) => [...new Set(items)].sort((a, b) => a.localeCompare(b, "pt-BR"));

/** A catalog version is immutable. Build the text index once, then page matching rows on the server. */
export function indexCatalog(items: CatalogOption[], equipment: CatalogEquipment[]) {
  const names = new Map(equipment.map((entry) => [entry.id, entry.name]));
  const muscles = items.flatMap((entry) => entry.muscles);
  const muscleGroups = sorted(muscles.map((m) => m.group));
  return {
    equipment: [...equipment].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    groups: sorted([
      ...items.flatMap((entry) => entry.primaryGroups),
      ...muscles.map((m) => m.group),
    ]),
    muscles: sorted(muscles.map((m) => m.name)),
    musclesByGroup: muscleGroups.map((group) => ({
      group,
      muscles: sorted(muscles.filter((m) => m.group === group).map((m) => m.name)),
    })),
    portions: sorted(muscles.flatMap((m) => (m.portion ? [m.portion] : []))),
    entries: items
      .map((item) => ({
        item,
        text: normalize(
          [
            item.exerciseId,
            item.namePt,
            item.nameEn,
            ...item.synonyms,
            ...item.primaryGroups,
            ...item.muscles.map((m) => [m.group, m.name, m.portion].join(" ")),
            ...item.configurations.flat().map((id) => names.get(id)),
          ].join(" "),
        ),
      }))
      .sort((a, b) => a.item.namePt.localeCompare(b.item.namePt, "pt-BR")),
  };
}

export function searchCatalogIndex(index: ReturnType<typeof indexCatalog>, query: CatalogSearch) {
  const { entries, ...facets } = index;
  const terms = normalize(query.query ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const order = query.ids && new Map(query.ids.map((id, i) => [id, i]));
  const equipment = new Set(query.equipmentIds);
  const groups = new Set(query.groups);
  const environment = query.availableEquipmentIds && new Set(query.availableEquipmentIds);
  const matches = entries.filter(({ item, text }) => {
    if (order && !order.has(item.exerciseId)) return false;
    if (terms.some((term) => !text.includes(term))) return false;
    if (
      groups.size &&
      !item.primaryGroups.some((g) => groups.has(g)) &&
      !item.muscles.some((m) => groups.has(m.group))
    )
      return false;
    if (
      (query.muscle || query.portion || query.role) &&
      !item.muscles.some(
        (m) =>
          (!query.muscle || query.muscle === m.name) &&
          (!query.portion || query.portion === m.portion) &&
          (!query.role || query.role === m.role),
      )
    )
      return false;
    // A selected item must belong to a configuration that is actually usable here.
    if (!environment && !equipment.size) return true;
    return item.configurations.some(
      (required) =>
        (!environment || required.every((id) => environment.has(id))) &&
        (!equipment.size ||
          (required.length === 0
            ? equipment.has("none")
            : required.some((id) => equipment.has(id)))),
    );
  });
  if (order) matches.sort((a, b) => order.get(a.item.exerciseId)! - order.get(b.item.exerciseId)!);
  const start = query.offset ?? 0;
  return {
    ...facets,
    total: matches.length,
    items: matches.slice(start, start + (query.limit ?? 40)).map((e) => e.item),
  };
}
