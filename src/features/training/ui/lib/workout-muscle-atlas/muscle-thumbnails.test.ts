import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { muscleThumbnail } from "./muscle-thumbnails";
import { muscleRegion } from "../../../domain/catalog-muscle-regions";

it("ships a distinct double-density image for each catalog group and no orphan files", () => {
  const groups = [
    "Peito",
    "Costas",
    "Ombros",
    "Bíceps",
    "Tríceps",
    "Antebraços",
    "Abdômen e core",
    "Lombar",
    "Glúteos",
    "Quadríceps",
    "Posteriores de coxa",
    "Adutores",
    "Abdutores",
    "Flexores do quadril",
    "Panturrilhas",
    "Tibiais anteriores",
  ];
  const files = groups.map((group) => {
    expect(muscleRegion(group)).not.toBe("other");
    const url = muscleThumbnail(group);
    expect(url).toBeDefined();
    const data = readFileSync("public" + url);
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([96, 96]);
    return url?.split("/").pop();
  });
  expect(files.sort()).toEqual(readdirSync("public/exercise-filters/muscles").sort());
  expect(muscleThumbnail("Unknown")).toBeUndefined();
});
