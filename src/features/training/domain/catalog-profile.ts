import type { CatalogMuscle, CatalogOption } from "./catalog.types";
import type { TrainingPlanMeasure } from "./training-plan-composition.types";

/** Catalog measures (`modalidade_de_medicao`) and the set fields each one fills. */
const measures: Readonly<Record<string, TrainingPlanMeasure>> = {
  repeticoes: "reps",
  repeticoes_por_lado: "repsPerSide",
  tempo: "seconds",
  distancia: "distance",
  distancia_e_tempo: "distanceTime",
  contatos: "contacts",
};

/**
 * Catalog load types (`modalidade_de_carga`) with known set fields. Unquantified resistance or
 * assistance is recorded without a load; an unknown type keeps the exercise unmapped.
 */
const loads: Readonly<Record<string, Readonly<{ load: boolean; assistance: boolean }>>> = {
  externa_total: { load: true, assistance: false },
  peso_corporal_com_carga_adicional: { load: true, assistance: false },
  carga_adicionada_treno: { load: true, assistance: false },
  assistencia_quantificada: { load: false, assistance: true },
  assistencia_nao_quantificada: { load: false, assistance: false },
  resistencia_elastica_nao_quantificada: { load: false, assistance: false },
  resistencia_manual: { load: false, assistance: false },
  nao_aplicavel: { load: false, assistance: false },
};

/** `MeasurementType` of an `ExerciseDefinition` for each set measure. */
export const definitionMeasurementTypes: Readonly<Record<TrainingPlanMeasure, string>> = {
  reps: "repetitions",
  repsPerSide: "per_side",
  seconds: "seconds",
  distance: "distance",
  distanceTime: "distance_time",
  contacts: "contacts",
};

const roles = new Set<CatalogMuscle["role"]>([
  "principal",
  "secundario",
  "estabilizador_relevante",
  "alvo_de_mobilidade",
]);

/** A `catalog_exercise` row as the seed stores it. */
export type CatalogExerciseRecord = Readonly<{
  id: string;
  namePt: string;
  nameEn: string;
  primaryGroups: readonly string[];
  anatomy: unknown;
  profile: unknown;
  /** Equipment required by each configuration, in configuration order. */
  configurations: readonly (readonly string[])[];
}>;

/** The set fields a catalog profile implies; `measure` is `null` when it implies none. */
export function readCatalogProfile(profile: unknown): Readonly<{
  measure: TrainingPlanMeasure | null;
  loadApplicable: boolean;
  assistance: boolean;
  synonyms: string[];
}> {
  const source = asRecord(profile);
  const load = loads[String(source.modalidade_de_carga)];
  const measure = load ? (measures[String(source.modalidade_de_medicao)] ?? null) : null;
  return {
    measure,
    loadApplicable: measure !== null && load!.load,
    assistance: measure !== null && load!.assistance,
    synonyms: strings(source.sinonimos_pt_br),
  };
}

/** The picker option of a catalog exercise. A proposed profile alone does not unmap it. */
export function toCatalogOption(record: CatalogExerciseRecord): CatalogOption {
  const profile = readCatalogProfile(record.profile);
  const card = asRecord(asRecord(record.anatomy).ficha);
  const muscles = (Array.isArray(card.musculos) ? card.musculos : []).flatMap((value) => {
    const entry = asRecord(value);
    const role = entry.papel as CatalogMuscle["role"];
    if (typeof entry.musculo !== "string" || typeof entry.grupo !== "string" || !roles.has(role))
      return [];
    return [
      {
        name: entry.musculo,
        group: entry.grupo,
        role,
        portion: typeof entry.porcao === "string" ? entry.porcao : null,
        inferred: entry.origem === "completado_por_regra",
      },
    ];
  });
  return {
    exerciseId: record.id,
    namePt: record.namePt,
    nameEn: record.nameEn,
    synonyms: profile.synonyms,
    primaryGroups: [...record.primaryGroups],
    muscles,
    configurations: record.configurations.length
      ? record.configurations.map((required) => [...required])
      : [[]],
    mapped: profile.measure !== null,
    measure: profile.measure,
    loadApplicable: profile.loadApplicable,
    assistance: profile.assistance,
    instructions: [],
  };
}

/** A legacy `ExerciseDefinition` that a saved plan still uses, as a picker option. */
export function toLegacyCatalogOption(
  definition: Readonly<{
    exerciseId: string;
    namePt: string;
    measurementType: string;
    loadApplicable: boolean;
    definition: unknown;
  }>,
): CatalogOption {
  const measure =
    (Object.entries(definitionMeasurementTypes).find(
      ([, type]) => type === definition.measurementType,
    )?.[0] as TrainingPlanMeasure | undefined) ?? null;
  const source = asRecord(definition.definition);
  return {
    exerciseId: definition.exerciseId,
    namePt: definition.namePt,
    nameEn: typeof source.name_en === "string" ? source.name_en : definition.namePt,
    synonyms: [],
    primaryGroups: [],
    muscles: [],
    configurations: [[]],
    mapped: measure !== null,
    measure,
    loadApplicable: definition.loadApplicable,
    assistance: false,
    instructions: strings(source.instructions),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
