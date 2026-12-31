import type { TrainingPlanMeasure } from "./training-plan-composition.types";

export type CatalogMuscle = {
  name: string;
  group: string;
  role: "principal" | "secundario" | "estabilizador_relevante" | "alvo_de_mobilidade";
  portion: string | null;
  inferred: boolean;
};
export type CatalogEquipment = { id: string; name: string };
export type CatalogOption = {
  exerciseId: string;
  namePt: string;
  nameEn: string;
  synonyms: string[];
  primaryGroups: string[];
  muscles: CatalogMuscle[];
  configurations: string[][];
  mapped: boolean;
  /** `null` while the catalog measure has no set fields; the item is then not `mapped`. */
  measure: TrainingPlanMeasure | null;
  loadApplicable: boolean;
  assistance: boolean;
  instructions: string[];
};
export type CatalogSearch = {
  ids?: string[];
  query?: string;
  equipmentIds?: string[];
  groups?: string[];
  muscle?: string;
  portion?: string;
  role?: string;
  availableEquipmentIds?: string[];
  offset?: number;
  limit?: number;
};
export type CatalogResult = {
  items: CatalogOption[];
  total: number;
  equipment: CatalogEquipment[];
  groups: string[];
  muscles: string[];
  /** The muscles of each group, for a grouped choice. */
  musclesByGroup: { group: string; muscles: string[] }[];
  portions: string[];
};
