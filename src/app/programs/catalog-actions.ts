"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getDatabaseClient } from "@/lib/db/client";
import { assertSameOriginRequest } from "@/lib/security/request-origin";
import { queryCatalog } from "@/features/training/data/query-catalog";
import type { CatalogSearch, CatalogResult } from "@/features/training/application/catalog.types";

const term = z.string().max(200);
const criteria = z.strictObject({
  ids: z.array(term).max(2000).optional(),
  query: term.optional(),
  equipmentIds: z.array(term).max(250).optional(),
  groups: z.array(term).max(100).optional(),
  availableEquipmentIds: z.array(term).max(250).optional(),
  muscle: term.optional(),
  portion: term.optional(),
  role: term.optional(),
  offset: z.int().min(0).optional(),
  limit: z.int().min(1).max(200).optional(),
});

export async function searchCatalog(query: CatalogSearch): Promise<CatalogResult> {
  assertSameOriginRequest(await headers());
  return queryCatalog(getDatabaseClient(), criteria.parse(query));
}
