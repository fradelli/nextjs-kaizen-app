import { describe, expect, it } from "vitest";

import { indexCatalog, searchCatalogIndex } from "./catalog-search";
import type { CatalogOption } from "./catalog.types";

const option = (exerciseId: string, overrides: Partial<CatalogOption> = {}): CatalogOption => ({
  exerciseId,
  namePt: exerciseId,
  nameEn: exerciseId,
  synonyms: [],
  primaryGroups: [],
  muscles: [],
  configurations: [[]],
  mapped: true,
  measure: "reps",
  loadApplicable: false,
  assistance: false,
  instructions: [],
  ...overrides,
});

const index = indexCatalog(
  [
    option("barra_fixa_pronada", {
      namePt: "Barra fixa pronada",
      synonyms: ["Pull-up"],
      primaryGroups: ["Costas"],
      configurations: [["barra_fixa"]],
    }),
    option("agachamento_com_barra_nas_costas", {
      namePt: "Agachamento com barra nas costas",
      muscles: [
        {
          name: "Quadríceps",
          group: "Quadríceps",
          role: "principal",
          portion: null,
          inferred: false,
        },
      ],
      configurations: [["barra", "rack"]],
    }),
    option("prancha", { namePt: "Prancha", mapped: false, measure: null }),
  ],
  [
    { id: "barra_fixa", name: "Barra fixa" },
    { id: "barra", name: "Barra" },
    { id: "rack", name: "Rack" },
  ],
);

const ids = (query: Parameters<typeof searchCatalogIndex>[1]) =>
  searchCatalogIndex(index, query).items.map((item) => item.exerciseId);

describe("searchCatalogIndex", () => {
  it("finds an exercise by a synonym, ignoring case and accents", () => {
    expect(ids({ query: "PULL UP" })).toEqual(["barra_fixa_pronada"]);
    expect(ids({ query: "quadriceps" })).toEqual(["agachamento_com_barra_nas_costas"]);
  });

  it("returns unmapped exercises too, so the picker can block them", () => {
    expect(searchCatalogIndex(index, {}).total).toBe(3);
  });

  it("filters by group and by equipment", () => {
    expect(ids({ groups: ["Costas"] })).toEqual(["barra_fixa_pronada"]);
    expect(ids({ equipmentIds: ["rack"] })).toEqual(["agachamento_com_barra_nas_costas"]);
    expect(ids({ equipmentIds: ["none"] })).toEqual(["prancha"]);
  });

  it("returns requested IDs in their order and pages the result", () => {
    expect(ids({ ids: ["prancha", "barra_fixa_pronada"] })).toEqual([
      "prancha",
      "barra_fixa_pronada",
    ]);
    const page = searchCatalogIndex(index, { offset: 1, limit: 1 });
    expect(page.total).toBe(3);
    expect(page.items).toHaveLength(1);
  });

  it("reports the facets of the whole catalog", () => {
    const { groups, equipment } = searchCatalogIndex(index, { query: "prancha" });
    expect(groups).toEqual(["Costas", "Quadríceps"]);
    expect(equipment.map((entry) => entry.id)).toEqual(["barra", "barra_fixa", "rack"]);
  });
});
