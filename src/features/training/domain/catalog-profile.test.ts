import { describe, expect, it } from "vitest";

import { readCatalogProfile, toCatalogOption, toLegacyCatalogOption } from "./catalog-profile";

const record = (profile: Record<string, unknown>) => ({
  id: "supino_reto_com_barra",
  namePt: "Supino reto com barra",
  nameEn: "Barbell Bench Press",
  primaryGroups: ["Peito"],
  configurations: [["barra", "banco"]],
  profile,
  anatomy: {
    ficha: {
      musculos: [
        { musculo: "Peitoral maior", grupo: "Peito", papel: "principal", porcao: "esternal" },
        {
          musculo: "Tríceps braquial",
          grupo: "Tríceps",
          papel: "secundario",
          origem: "completado_por_regra",
        },
        { musculo: "Desconhecido", grupo: "X", papel: "outro" },
      ],
    },
  },
});

describe("readCatalogProfile", () => {
  it("maps a carry to a loaded distance", () => {
    expect(
      readCatalogProfile({
        modalidade_de_medicao: "distancia",
        modalidade_de_carga: "externa_total",
      }),
    ).toMatchObject({ measure: "distance", loadApplicable: true, assistance: false });
  });

  it("maps quantified assistance apart from a load", () => {
    expect(
      readCatalogProfile({
        modalidade_de_medicao: "repeticoes",
        modalidade_de_carga: "assistencia_quantificada",
      }),
    ).toMatchObject({ measure: "reps", loadApplicable: false, assistance: true });
  });

  it("leaves an unknown measure or load type unmapped", () => {
    expect(
      readCatalogProfile({ modalidade_de_medicao: "voltas", modalidade_de_carga: "externa_total" })
        .measure,
    ).toBeNull();
    expect(
      readCatalogProfile({ modalidade_de_medicao: "repeticoes", modalidade_de_carga: "nova" }),
    ).toMatchObject({
      measure: null,
      loadApplicable: false,
    });
  });
});

describe("toCatalogOption", () => {
  it("keeps muscles with their level, portion, and inference", () => {
    const option = toCatalogOption(
      record({
        modalidade_de_medicao: "repeticoes",
        modalidade_de_carga: "externa_total",
        status: "proposta_editorial",
        sinonimos_pt_br: ["Supino"],
      }),
    );
    expect(option).toMatchObject({
      mapped: true,
      measure: "reps",
      loadApplicable: true,
      synonyms: ["Supino"],
    });
    expect(option.muscles).toEqual([
      {
        name: "Peitoral maior",
        group: "Peito",
        role: "principal",
        portion: "esternal",
        inferred: false,
      },
      {
        name: "Tríceps braquial",
        group: "Tríceps",
        role: "secundario",
        portion: null,
        inferred: true,
      },
    ]);
    expect(option.instructions).toEqual([]);
  });

  it("gives an exercise without equipment one empty configuration", () => {
    expect(toCatalogOption({ ...record({}), configurations: [] }).configurations).toEqual([[]]);
  });
});

describe("toLegacyCatalogOption", () => {
  it("keeps a legacy definition and its instructions", () => {
    expect(
      toLegacyCatalogOption({
        exerciseId: "box_dip_chairs",
        namePt: "Mergulho entre cadeiras",
        measurementType: "repetitions",
        loadApplicable: false,
        definition: { instructions: ["Desça devagar."] },
      }),
    ).toMatchObject({
      exerciseId: "box_dip_chairs",
      mapped: true,
      measure: "reps",
      instructions: ["Desça devagar."],
    });
  });
});
