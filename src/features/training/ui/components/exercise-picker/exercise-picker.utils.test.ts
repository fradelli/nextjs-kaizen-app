import { describe, expect, it } from "vitest";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import { emptyExercisePickerPreferences } from "@/features/training/application/exercise-picker-preferences";
import { buildSearch, noFilters, toggleSelection } from "./exercise-picker.utils";

const option = (exerciseId: string) => ({ exerciseId }) as CatalogOption;

describe("toggleSelection", () => {
  it("keeps the order of selection and removes on a second toggle", () => {
    const a = toggleSelection([], option("a"), false);
    const ab = toggleSelection(a, option("b"), false);
    expect(ab.map((item) => item.exerciseId)).toEqual(["a", "b"]);
    expect(toggleSelection(ab, option("a"), false).map((item) => item.exerciseId)).toEqual(["b"]);
  });

  it("takes a single choice when replacing", () => {
    const next = toggleSelection([option("a")], option("b"), true);
    expect(next.map((item) => item.exerciseId)).toEqual(["b"]);
  });
});

describe("buildSearch", () => {
  const preferences = {
    ...emptyExercisePickerPreferences(),
    favorites: ["f"],
    environments: [{ id: "home", name: "Home", equipmentIds: ["bar"] }],
  };

  it("omits empty criteria", () => {
    expect(buildSearch("all", noFilters, preferences, 0)).toEqual({ offset: 0, limit: 50 });
  });

  it("limits a tab to its exercise IDs and applies the environment", () => {
    const search = buildSearch(
      "favorites",
      { ...noFilters, query: " hip ", environmentId: "home" },
      preferences,
      50,
    );
    expect(search).toMatchObject({
      ids: ["f"],
      query: "hip",
      availableEquipmentIds: ["bar"],
      offset: 50,
    });
  });

  it("drops the environment on show all", () => {
    const search = buildSearch(
      "all",
      { ...noFilters, environmentId: "home", showAll: true },
      preferences,
      0,
    );
    expect(search.availableEquipmentIds).toBeUndefined();
  });
});
