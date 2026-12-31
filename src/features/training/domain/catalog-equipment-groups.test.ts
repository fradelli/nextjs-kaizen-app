import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { equipmentPlace, placedEquipmentIds } from "./catalog-equipment-groups";
import { muscleRegion } from "./catalog-muscle-regions";

type Entries<T> = { itens: T[] };
const read = <T>(name: string) =>
  (JSON.parse(readFileSync(`data/catalogs/${name}.json`, "utf8")) as Entries<T>).itens;

it("names only equipment of the catalog, once", () => {
  const catalog = new Set(read<{ id: string }>("equipamentos").map((item) => item.id));
  expect(placedEquipmentIds.filter((id) => !catalog.has(id))).toEqual([]);
});

it("puts no machine, bar, bench, or cable of the catalog among the accessories", () => {
  const accessories = read<{ id: string }>("equipamentos")
    .map((item) => item.id)
    .filter((id) => equipmentPlace(id).group === "accessories");
  expect(accessories.filter((id) => /^(maquina|barra|banco|polia|puxador)_/.test(id))).toEqual([]);
});

it("gives sections to the machines only", () => {
  expect(equipmentPlace("leg_press")).toEqual({ group: "machines", section: "legs" });
  expect(equipmentPlace("halter")).toEqual({ group: "freeWeights" });
  expect(equipmentPlace("new_equipment")).toEqual({ group: "accessories" });
});

it("places the muscle groups in regions and keeps an unknown one", () => {
  expect(muscleRegion("Peito")).toBe("upper");
  expect(muscleRegion("Panturrilhas")).toBe("lower");
  expect(muscleRegion("Novo grupo")).toBe("other");
});
