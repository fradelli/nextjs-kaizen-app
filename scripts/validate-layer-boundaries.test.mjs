import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import test from "node:test";
import { validateLayerBoundaries } from "./validate-layer-boundaries.mjs";

function withRepository(files, assertion) {
  const root = mkdtempSync(resolve(tmpdir(), "kaizen-layer-boundaries-"));
  try {
    for (const [path, content] of Object.entries(files)) {
      const absolute = resolve(root, path);
      mkdirSync(resolve(absolute, ".."), { recursive: true });
      writeFileSync(absolute, content);
    }
    assertion(root);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
}

test("accepts inward dependencies", () =>
  withRepository(
    {
      "src/features/example/domain/entity.ts": "export type Entity = {};",
      "src/features/example/application/use-case.ts":
        'import type { Entity } from "../domain/entity"; export type Result = Entity;',
      "src/features/example/data/repository.ts":
        'import type { Result } from "../application/use-case"; export type Stored = Result;',
    },
    (root) => assert.deepEqual(validateLayerBoundaries({ repositoryRoot: root }), []),
  ));

test("rejects domain, application and UI dependencies on infrastructure", () =>
  withRepository(
    {
      "src/features/example/data/repository.ts": "export const repository = {};",
      "src/features/example/domain/entity.ts": 'import { repository } from "../data/repository";',
      "src/features/example/application/use-case.ts":
        'import { repository } from "../data/repository";',
      "src/features/example/components/card/card.tsx":
        'import { repository } from "../../data/repository";',
    },
    (root) => assert.equal(validateLayerBoundaries({ repositoryRoot: root }).length, 3),
  ));

test("rejects infrastructure in a client boundary", () =>
  withRepository(
    {
      "src/lib/db/client.ts": "export const database = {};",
      "src/features/example/hooks/use-example.ts":
        '"use client";\nimport { database } from "@/lib/db/client";',
    },
    (root) => assert.equal(validateLayerBoundaries({ repositoryRoot: root }).length, 1),
  ));

const feature = "src/features/example";

function errorsOf(files, options = {}) {
  let errors;
  withRepository(files, (root) => {
    errors = validateLayerBoundaries({ repositoryRoot: root, ...options });
  });
  return errors;
}

const rejected = [
  ["a package in domain", "domain/rule.ts", 'import { z } from "zod";', "domain cannot import zod"],
  [
    "a network module in domain",
    "domain/rule.ts",
    'import { get } from "node:https";',
    "domain cannot import node:https",
  ],
  [
    "application in domain",
    "domain/rule.ts",
    'import type { Port } from "../application/port";',
    `domain cannot import ${feature}/application/port`,
  ],
  [
    "ui in application",
    "application/use-case.ts",
    'import { Card } from "../ui/components/card/card";',
    `application cannot import ${feature}/ui/components/card/card`,
  ],
  [
    "a framework package in application",
    "application/use-case.ts",
    'import { revalidatePath } from "next/cache";',
    "application cannot import next/cache",
  ],
  [
    "ui in data",
    "data/repository.ts",
    'import { format } from "../ui/format";',
    `data cannot import ${feature}/ui/format`,
  ],
  [
    "React in data",
    "data/repository.ts",
    'import { cache } from "react";',
    "data cannot import react",
  ],
  [
    "a repository script in data",
    "data/repository.ts",
    'import { check } from "../../../../scripts/check.mjs";',
    "data cannot import scripts/check.mjs",
  ],
  [
    "a dynamic import of data in ui",
    "ui/components/card/card.tsx",
    'export const load = () => import("../../../data/repository");',
    `ui cannot import ${feature}/data/repository`,
  ],
  [
    "data in a ui file outside components",
    "ui/format.ts",
    'export { repository } from "../data/repository";',
    `ui cannot import ${feature}/data/repository`,
  ],
  [
    "a type of the generated client in ui",
    "ui/format.ts",
    'export type Row = import("@/generated/prisma/client").Todo;',
    "ui cannot import src/generated/prisma/client",
  ],
  [
    "the Prisma package in ui",
    "ui/hooks/use-rows.ts",
    'const { Prisma } = require("@prisma/client");',
    "ui cannot import @prisma/client",
  ],
  [
    "the Prisma command in ui",
    "ui/format.ts",
    'import prisma from "prisma";',
    "ui cannot import prisma",
  ],
  [
    "app in ui",
    "ui/format.ts",
    'import { action } from "@/app/actions";',
    "ui cannot import src/app/actions",
  ],
  [
    "a script in ui",
    "ui/format.ts",
    'import { check } from "@/../scripts/check.mjs";',
    "ui cannot import scripts/check.mjs",
  ],
  [
    "the seed in ui",
    "ui/format.ts",
    'import { seed } from "@/../prisma/seed";',
    "ui cannot import prisma/seed",
  ],
  [
    "the environment module in ui",
    "ui/format.ts",
    'import { env } from "@/lib/env/server";',
    "ui cannot import src/lib/env/server",
  ],
  [
    "the security module in ui",
    "ui/format.ts",
    'import { origin } from "@/lib/security/origin";',
    "ui cannot import src/lib/security/origin",
  ],
  [
    "data hidden behind an alias with parent folders",
    "ui/format.ts",
    'import { repository } from "@/features/example/application/../data/repository";',
    `ui cannot import ${feature}/data/repository`,
  ],
  [
    "data in a feature file outside the layers",
    "index.ts",
    'export { repository } from "./data/repository";',
    `ui cannot import ${feature}/data/repository`,
  ],
  [
    "import equals of data in ui",
    "ui/format.ts",
    'import repository = require("../data/repository");',
    `ui cannot import ${feature}/data/repository`,
  ],
];

const rejectedOutsideFeatures = [
  [
    "a server package in shared code",
    "src/lib/viewport/viewport.ts",
    'import { Pool } from "pg";',
    "shared code cannot import pg",
  ],
  [
    "a script in server code outside the features",
    "src/lib/db/client.ts",
    'import { check } from "../../../scripts/check.mjs";',
    "shared code cannot import scripts/check.mjs",
  ],
  [
    "data in a component of a route",
    "src/app/plans/components/card/card.tsx",
    'import { repository } from "@/features/example/data/repository";',
    `ui cannot import ${feature}/data/repository`,
  ],
  [
    "data in client code of a route",
    "src/app/plans/view.tsx",
    '"use client"; import { repository } from "@/features/example/data/repository";',
    `client code cannot import ${feature}/data/repository`,
  ],
  [
    "a server module in client code behind an alias with parent folders",
    "src/app/plans/view.tsx",
    '"use client"; import { database } from "@/components/../lib/db/client";',
    "client code cannot import src/lib/db/client",
  ],
  [
    "a script in a route",
    "src/app/page.tsx",
    'import { check } from "../../scripts/check.mjs";',
    "app cannot import scripts/check.mjs",
  ],
  [
    "a layer in shared code",
    "src/lib/viewport/viewport.ts",
    'export { repository } from "@/features/example/data/repository";',
    `shared code cannot import ${feature}/data/repository`,
  ],
  [
    "the database in shared code that the interface can use",
    "src/lib/viewport/viewport.ts",
    'export { database } from "@/lib/db/client";',
    "shared code cannot import src/lib/db/client",
  ],
  [
    "a layer in server code outside the features",
    "src/lib/db/client.ts",
    'import { repository } from "@/features/example/data/repository";',
    `shared code cannot import ${feature}/data/repository`,
  ],
];

for (const [name, path, content, message] of rejectedOutsideFeatures)
  test(`rejects ${name}`, () =>
    assert.deepEqual(errorsOf({ [path]: content }), [`${path}: ${message}.`]));

for (const content of [
  'import process from "./process"; export const name = process.name;',
  'import * as global from "./global"; export const name = global.name;',
  'import { process as step } from "./steps"; export const name = step.name;',
  'export { process as step } from "./steps";',
  "class process {} export const step = new process();",
])
  test(`accepts a name of the file that matches a global: ${content}`, () =>
    assert.deepEqual(errorsOf({ [`${feature}/domain/rule.ts`]: content }), []));

test("rejects a computed import", () =>
  assert.deepEqual(
    errorsOf({ [`${feature}/ui/format.ts`]: "export const load = (n) => import(`../data/${n}`);" }),
    [`${feature}/ui/format.ts: a computed import cannot be checked; use a literal path.`],
  ));

for (const [name, path, content, message] of rejected)
  test(`rejects ${name}`, () =>
    assert.deepEqual(errorsOf({ [`${feature}/${path}`]: content }), [
      `${feature}/${path}: ${message}.`,
    ]));

for (const content of [
  "export const zone = process.env.TZ;",
  'export const zone = process["env"].TZ;',
  "export const zone = globalThis.process.env.TZ;",
  "const { env } = process; export const zone = env.TZ;",
  "export const zone = (process as any).env.TZ;",
  "export const zone = process!.env.TZ;",
  "const { process: current } = globalThis; export const zone = current.env.TZ;",
  "export const read = (current = process) => current.env.TZ;",
  "export const names = () => Object.keys({ process });",
])
  test(`rejects the environment in domain: ${content}`, () =>
    assert.deepEqual(errorsOf({ [`${feature}/domain/rule.ts`]: content }), [
      `${feature}/domain/rule.ts: domain cannot read process or the global object.`,
    ]));

test("accepts what each layer may use", () =>
  assert.deepEqual(
    errorsOf({
      [`${feature}/domain/rule.ts`]:
        'import { isDeepStrictEqual } from "node:util";\n// import { z } from "zod"; process.env.TZ\nexport const label = (process: { name: string }) => process.name; export const same = isDeepStrictEqual;',
      [`${feature}/application/use-case.ts`]:
        'import { z } from "zod"; import { same } from "../domain/rule"; export const input = z.custom(same);',
      [`${feature}/data/repository.ts`]:
        'import "server-only"; import { randomUUID } from "node:crypto"; import { Prisma } from "@/generated/prisma/client"; import { input } from "../application/use-case"; export const repository = [Prisma, randomUUID, input];',
      [`${feature}/ui/card.tsx`]:
        '"use client"; import { useState } from "react"; import { same } from "../domain/rule"; import { input } from "../application/use-case"; export const Card = () => useState([same, input]);',
      "src/lib/db/client.ts":
        'import { Pool } from "pg"; import { url } from "@/lib/env/server"; export const pool = new Pool(url);',
      "src/lib/env/server.ts": "export const url = process.env.DATABASE_URL;",
      "src/lib/viewport/viewport.ts":
        'import { useState } from "react"; export const useViewport = useState;',
      "src/app/page.tsx":
        'import { repository } from "@/features/example/data/repository"; import { Card } from "@/features/example/ui/card"; export default [repository, Card];',
    }),
    [],
  ));

test("rejects a runtime import cycle and names its files", () =>
  assert.deepEqual(
    errorsOf({
      [`${feature}/domain/a.ts`]: 'import { b } from "./b"; export const a = () => b;',
      [`${feature}/domain/b.ts`]: 'import { c } from "./c"; export const b = () => c;',
      [`${feature}/domain/c/index.ts`]: 'import { a } from "../a"; export const c = () => a;',
    }),
    [`Import cycle: ${feature}/domain/a.ts, ${feature}/domain/b.ts, ${feature}/domain/c/index.ts.`],
  ));

test("finds a cycle written with .js specifiers", () =>
  assert.deepEqual(
    errorsOf({
      [`${feature}/domain/a.ts`]: 'import { b } from "./b.js"; export const a = () => b;',
      [`${feature}/domain/b.ts`]: 'import { a } from "./a.js"; export const b = () => a;',
    }),
    [`Import cycle: ${feature}/domain/a.ts, ${feature}/domain/b.ts.`],
  ));

test("accepts a cycle of types only", () =>
  assert.deepEqual(
    errorsOf({
      [`${feature}/domain/a.ts`]: 'import type { B } from "./b"; export type A = { b: B };',
      [`${feature}/domain/b.ts`]: 'import { type A } from "./a"; export type B = { a?: A };',
    }),
    [],
  ));

const knownViolation = {
  source: `${feature}/data/repository.ts`,
  target: "scripts/check.mjs",
};

test("accepts a known violation only while the import exists", () => {
  const files = {
    [knownViolation.source]: 'import { check } from "../../../../scripts/check.mjs"; check();',
  };
  assert.deepEqual(errorsOf(files, { knownViolations: [knownViolation] }), []);
  assert.deepEqual(
    errorsOf({ [knownViolation.source]: "" }, { knownViolations: [knownViolation] }),
    [
      `${knownViolation.source}: the known violation of scripts/check.mjs no longer exists; remove it from the list.`,
    ],
  );
});
