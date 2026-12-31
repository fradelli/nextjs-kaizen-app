/** The regions that gather the muscle groups of the catalog, in the order they are shown. */
export const muscleRegions = ["upper", "arms", "core", "lower", "other"] as const;
export type MuscleRegion = (typeof muscleRegions)[number];

const regions: Readonly<Record<string, MuscleRegion>> = {
  Peito: "upper",
  Costas: "upper",
  Ombros: "arms",
  Bíceps: "arms",
  Tríceps: "arms",
  Antebraços: "arms",
  "Abdômen e core": "core",
  Lombar: "core",
  Glúteos: "lower",
  Quadríceps: "lower",
  "Posteriores de coxa": "lower",
  Adutores: "lower",
  Abdutores: "lower",
  "Flexores do quadril": "lower",
  Panturrilhas: "lower",
  "Tibiais anteriores": "lower",
};

/** A group the list does not name stays findable at the end. */
export const muscleRegion = (group: string): MuscleRegion => regions[group] ?? "other";
