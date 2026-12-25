import { existsSync, readFileSync, readdirSync } from "node:fs";
import { isBuiltin } from "node:module";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Enforces the "Dependências permitidas" table of docs/architecture/TARGET-ARCHITECTURE.md.

/** Accepted until the import is removed. An entry that matches nothing fails the check. */
const knownViolations = [
  {
    source: "src/features/plan-definition-import/data/plan-definition-snapshot-validation.rules.ts",
    target: "scripts/validate-data.mjs",
  },
];

const networkModules = /^(?:node:)?(?:dgram|dns|http|http2|https|net|tls)(?:\/|$)/;
const serverPackages = /^(?:@prisma\/|(?:pg|prisma)(?:\/|$)|server-only$)/;
const serverPaths = /^src\/(?:generated|lib\/(?:db|env|security))\//;

const layerRules = {
  domain: {
    allowsLayer: ["domain"],
    allowsPath: () => false,
    allowsPackage: (name) =>
      isBuiltin(name) && !networkModules.test(name) && !/^(?:node:)?process$/.test(name),
  },
  application: {
    allowsLayer: ["application", "domain"],
    allowsPath: () => false,
    allowsPackage: (name) => name === "zod",
  },
  data: {
    allowsLayer: ["data", "application", "domain"],
    allowsPath: (path) => serverPaths.test(path),
    allowsPackage: (name) => isBuiltin(name) || serverPackages.test(name) || name === "zod",
  },
  ui: {
    allowsLayer: ["ui", "application", "domain"],
    allowsPath: isClientSafePath,
    allowsPackage: (name) => !isServerPackage(name),
  },
  app: {
    allowsLayer: ["app", "ui", "data", "application", "domain"],
    allowsPath: isApplicationPath,
    allowsPackage: () => true,
  },
  // Files outside the layers, such as src/lib and src/i18n, cannot carry a layer to another one.
  shared: {
    allowsLayer: [],
    allowsPath: isClientSafePath,
    allowsPackage: (name) => !isServerPackage(name),
  },
  server: {
    allowsLayer: [],
    allowsPath: isApplicationPath,
    allowsPackage: () => true,
  },
};

function isServerPackage(name) {
  return isBuiltin(name) || serverPackages.test(name);
}

function isApplicationPath(path) {
  return path.startsWith("src/") || path.startsWith("messages/");
}

function isClientSafePath(path) {
  return isApplicationPath(path) && !serverPaths.test(path);
}

function collectSourceFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? collectSourceFiles(path) : [path];
  });
}

function repositoryPath(repositoryRoot, path) {
  return relative(repositoryRoot, path).replaceAll("\\", "/");
}

/** The layer of a file, or `undefined` for a file outside the layers. */
function layerOf(path) {
  if (path.startsWith("src/components/")) return "ui";
  if (path.startsWith("src/app/")) return /\/(?:components|hooks)\//.test(path) ? "ui" : "app";
  // Any other folder of a feature follows the strictest rules that still render: those of `ui`.
  if (path.startsWith("src/features/"))
    return path.match(/^src\/features\/[^/]+\/(domain|application|data)\//)?.[1] ?? "ui";
  return undefined;
}

/** The repository file an import points to, or `undefined` for a package. */
function resolveImport(repositoryRoot, importer, specifier, files) {
  let base;
  if (specifier.startsWith("@/")) base = resolve(repositoryRoot, "src", specifier.slice(2));
  else if (/^\.{1,2}(?:\/|$)/.test(specifier))
    base = resolve(repositoryRoot, dirname(importer), specifier);
  else return undefined;
  const path = repositoryPath(repositoryRoot, base);
  const withoutExtension = path.replace(/\.jsx?$/, "");
  const candidates = [
    path,
    ...[path, withoutExtension].flatMap((name) => [`${name}.ts`, `${name}.tsx`]),
    `${path}/index.ts`,
    `${path}/index.tsx`,
  ];
  return candidates.find((candidate) => files.has(candidate)) ?? path;
}

function isTypeOnly(clause) {
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  const names = clause.exportClause ?? clause.namedBindings;
  return (
    !clause.name &&
    !!names &&
    (ts.isNamedImports(names) || ts.isNamedExports(names)) &&
    names.elements.length > 0 &&
    names.elements.every((element) => element.isTypeOnly)
  );
}

/** Every import, export, `import()`, `require()`, and import type of a file. */
function readModule(sourceFile) {
  const imports = [];
  let readsGlobals = false;
  let hasComputedImport = false;
  const add = (specifier, typeOnly) => {
    if (specifier && ts.isStringLiteralLike(specifier))
      imports.push({ specifier: specifier.text, typeOnly });
  };
  const declaredNames = collectDeclaredNames(sourceFile);
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) add(node.moduleSpecifier, isTypeOnly(node.importClause));
    else if (ts.isExportDeclaration(node)) add(node.moduleSpecifier, isTypeOnly(node));
    else if (ts.isExternalModuleReference(node)) add(node.expression, node.parent.isTypeOnly);
    else if (ts.isImportTypeNode(node)) add(node.argument.literal, true);
    else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      if (node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]))
        add(node.arguments[0], false);
      else hasComputedImport = true;
    } else if (isGlobalReference(node, declaredNames)) readsGlobals = true;
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { imports, readsGlobals, hasComputedImport, isClient: hasClientDirective(sourceFile) };
}

function collectDeclaredNames(sourceFile) {
  const names = new Set();
  const visit = (node) => {
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isBindingElement(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isClassDeclaration(node) ||
        ts.isImportClause(node) ||
        ts.isNamespaceImport(node) ||
        ts.isImportSpecifier(node)) &&
      node.name &&
      ts.isIdentifier(node.name)
    )
      names.add(node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return names;
}

/** A use of `process`, `global`, or `globalThis` as a value, unless the file declares the name. */
function isGlobalReference(node, declaredNames) {
  if (!ts.isIdentifier(node) || !["process", "global", "globalThis"].includes(node.text))
    return false;
  if (declaredNames.has(node.text)) return false;
  const { parent } = node;
  const isMemberName =
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    ((ts.isBindingElement(parent) ||
      ts.isImportSpecifier(parent) ||
      (ts.isExportSpecifier(parent) && !!parent.parent.parent.moduleSpecifier)) &&
      parent.propertyName === node) ||
    (parent.name === node && !ts.isShorthandPropertyAssignment(parent));
  return !isMemberName && !ts.isTypeReferenceNode(parent) && !ts.isQualifiedName(parent);
}

function hasClientDirective(sourceFile) {
  for (const statement of sourceFile.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression))
      return false;
    if (statement.expression.text === "use client") return true;
  }
  return false;
}

function isForbidden(source, target, isPackage) {
  const rule = layerRules[layerOf(source) ?? (serverPaths.test(source) ? "server" : "shared")];
  if (isPackage) return !rule.allowsPackage(target);
  const targetLayer = layerOf(target);
  return targetLayer ? !rule.allowsLayer.includes(targetLayer) : !rule.allowsPath(target);
}

function isServerOnly(target, isPackage) {
  if (isPackage) return isServerPackage(target);
  return layerOf(target) === "data" || (!layerOf(target) && !isClientSafePath(target));
}

/** Groups of files that import each other at runtime (Tarjan's algorithm). */
function findCycles(graph) {
  const order = new Map();
  const lowest = new Map();
  const stack = [];
  const cycles = [];
  const visit = (file) => {
    order.set(file, order.size);
    lowest.set(file, order.get(file));
    stack.push(file);
    for (const target of graph.get(file) ?? []) {
      if (!order.has(target)) visit(target);
      if (stack.includes(target)) lowest.set(file, Math.min(lowest.get(file), lowest.get(target)));
    }
    if (lowest.get(file) !== order.get(file)) return;
    const group = stack.splice(stack.indexOf(file));
    if (group.length > 1 || graph.get(file)?.has(file)) cycles.push(group.sort());
  };
  for (const file of graph.keys()) if (!order.has(file)) visit(file);
  return cycles;
}

export function validateLayerBoundaries({
  repositoryRoot = process.cwd(),
  knownViolations: known = [],
} = {}) {
  const files = new Set(
    collectSourceFiles(resolve(repositoryRoot, "src"))
      .map((path) => repositoryPath(repositoryRoot, path))
      .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path)),
  );
  const errors = [];
  const graph = new Map();
  const matched = new Set();
  for (const source of files) {
    const content = readFileSync(resolve(repositoryRoot, source), "utf8");
    const sourceFile = ts.createSourceFile(source, content, ts.ScriptTarget.Latest, true);
    const { imports, readsGlobals, hasComputedImport, isClient } = readModule(sourceFile);
    const sourceLayer = layerOf(source);
    if (sourceLayer === "domain" && readsGlobals)
      errors.push(`${source}: domain cannot read process or the global object.`);
    if (hasComputedImport)
      errors.push(`${source}: a computed import cannot be checked; use a literal path.`);
    graph.set(source, new Set());
    for (const { specifier, typeOnly } of imports) {
      const path = resolveImport(repositoryRoot, source, specifier, files);
      const target = path ?? specifier;
      if (path && !typeOnly && files.has(path)) graph.get(source).add(path);
      const forbidden = isForbidden(source, target, !path);
      const serverInClient = isClient && isServerOnly(target, !path);
      if (!forbidden && !serverInClient) continue;
      const entry = known.find((item) => item.source === source && item.target === target);
      if (entry) matched.add(entry);
      else if (forbidden)
        errors.push(`${source}: ${sourceLayer ?? "shared code"} cannot import ${target}.`);
      else errors.push(`${source}: client code cannot import ${target}.`);
    }
  }
  for (const cycle of findCycles(graph)) errors.push(`Import cycle: ${cycle.join(", ")}.`);
  for (const entry of known)
    if (!matched.has(entry))
      errors.push(
        `${entry.source}: the known violation of ${entry.target} no longer exists; remove it from the list.`,
      );
  return [...new Set(errors)].sort();
}

const currentFile = fileURLToPath(import.meta.url);
if (resolve(process.argv[1] ?? "") === currentFile) {
  const errors = validateLayerBoundaries({ knownViolations });
  if (errors.length) {
    console.error("Layer boundary validation failed:\n");
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else console.log("Layer boundary validation passed.");
}
