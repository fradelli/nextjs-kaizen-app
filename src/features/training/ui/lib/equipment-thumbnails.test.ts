import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

import { equipmentThumbnail } from "./equipment-thumbnails";

it("maps each equipment to one reviewed local 48px SVG", () => {
  const { itens } = JSON.parse(readFileSync("data/catalogs/equipamentos.json", "utf8")) as {
    itens: { id: string }[];
  };
  expect(readdirSync("public/exercise-filters/equipment").sort()).toEqual(
    itens.map(({ id }) => id + ".svg").sort(),
  );
  for (const { id } of itens) {
    const url = equipmentThumbnail(id);
    expect(url).toBe("/exercise-filters/equipment/" + id + ".svg");
    expect(readFileSync("public" + url, "utf8")).toContain('width="48" height="48"');
  }
  expect(equipmentThumbnail("unknown")).toBeUndefined();
});
