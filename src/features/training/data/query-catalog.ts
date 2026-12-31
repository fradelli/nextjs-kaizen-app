import "server-only";

import type { PrismaClient } from "@/generated/prisma/client";
import type { CatalogResult, CatalogSearch } from "../application/catalog.types";
import { indexCatalog, searchCatalogIndex } from "../domain/catalog-search";
import { toCatalogOption, toLegacyCatalogOption } from "../domain/catalog-profile";
import type { CatalogOption } from "../domain/catalog.types";

type CatalogClient = Pick<
  PrismaClient,
  | "catalogImport"
  | "catalogExercise"
  | "catalogEquipment"
  | "catalogExerciseAlias"
  | "exerciseDefinition"
>;
type CatalogIndex = ReturnType<typeof indexCatalog>;

/** One index per applied catalog package; a package never changes after it is applied. */
let cached: Readonly<{ importId: string; index: CatalogIndex }> | null = null;

/**
 * A page of catalog exercises with the facets of the whole catalog. With `ids`, the page holds
 * those exercises in that order: an alias opens its exercise, and an ID outside the catalog opens
 * the newest legacy definition, so a saved plan keeps showing what it uses.
 */
export async function queryCatalog(
  client: CatalogClient,
  query: CatalogSearch,
): Promise<CatalogResult> {
  const index = await readIndex(client);
  if (!query.ids) return searchCatalogIndex(index, query);

  const known = new Set(index.entries.map((entry) => entry.item.exerciseId));
  const aliases = new Map(
    (
      await client.catalogExerciseAlias.findMany({
        where: { id: { in: query.ids.filter((id) => !known.has(id)) } },
        select: { id: true, exerciseId: true },
      })
    ).map((alias) => [alias.id, alias.exerciseId]),
  );
  const ids = [...new Set(query.ids.map((id) => aliases.get(id) ?? id))];
  const missing = ids.filter((id) => !known.has(id));
  const legacy = await readLegacyOptions(client, missing);
  if (legacy.length === 0) return searchCatalogIndex(index, { ...query, ids });

  const wanted = new Set(ids);
  const items = [
    ...index.entries
      .filter((entry) => wanted.has(entry.item.exerciseId))
      .map((entry) => entry.item),
    ...legacy,
  ];
  const page = searchCatalogIndex(indexCatalog(items, index.equipment), { ...query, ids });
  // The facets still describe the whole catalog, not only the requested IDs.
  const { equipment, groups, muscles, musclesByGroup, portions } = index;
  return { ...page, equipment, groups, muscles, musclesByGroup, portions };
}

async function readIndex(client: CatalogClient): Promise<CatalogIndex> {
  const latest = await client.catalogImport.findFirst({
    orderBy: { appliedAt: "desc" },
    select: { id: true },
  });
  const importId = latest?.id ?? "";
  if (cached?.importId === importId) return cached.index;
  const [exercises, equipment] = await Promise.all([
    client.catalogExercise.findMany({
      select: {
        id: true,
        namePt: true,
        nameEn: true,
        primaryGroups: true,
        anatomy: true,
        profile: true,
        requirements: {
          where: { optional: false },
          select: { configuration: true, equipmentId: true },
        },
      },
    }),
    client.catalogEquipment.findMany({ select: { id: true, namePt: true } }),
  ]);
  const index = indexCatalog(
    exercises.map((row) => toCatalogOption({ ...row, configurations: readConfigurations(row) })),
    equipment.map((row) => ({ id: row.id, name: row.namePt })),
  );
  cached = { importId, index };
  return index;
}

/** Required equipment per configuration, from the profile so that a configuration with none stays. */
function readConfigurations(
  row: Readonly<{
    profile: unknown;
    requirements: readonly Readonly<{ configuration: number; equipmentId: string }>[];
  }>,
): string[][] {
  const profile = row.profile as { requisitos_de_equipamentos?: { configuracoes?: unknown[] } };
  const count = Math.max(
    profile?.requisitos_de_equipamentos?.configuracoes?.length ?? 0,
    ...row.requirements.map((entry) => entry.configuration + 1),
  );
  const configurations: string[][] = Array.from({ length: count }, () => []);
  for (const entry of row.requirements)
    configurations[entry.configuration]!.push(entry.equipmentId);
  return configurations;
}

async function readLegacyOptions(
  client: CatalogClient,
  exerciseIds: readonly string[],
): Promise<CatalogOption[]> {
  if (exerciseIds.length === 0) return [];
  const rows = await client.exerciseDefinition.findMany({
    where: { exerciseId: { in: [...exerciseIds] } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      exerciseId: true,
      namePt: true,
      measurementType: true,
      loadApplicable: true,
      definition: true,
    },
  });
  const newest = new Map<string, CatalogOption>();
  for (const row of rows)
    if (!newest.has(row.exerciseId)) newest.set(row.exerciseId, toLegacyCatalogOption(row));
  return [...newest.values()];
}

/** Forget the cached index; for tests that load another package. */
export function resetCatalogCache(): void {
  cached = null;
}
