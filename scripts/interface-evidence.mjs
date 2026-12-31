// Validates the evidence that a pull request with interface code must carry:
// https://github.com/fradelli/playbook/blob/main/standards/frontend/component-reuse.md#evidence
// The format is in docs/delivery/PULL-REQUEST-STANDARD.md, section "Interface evidence".

const interfaceFilePattern = /^src\/.+(?:\.tsx|\.module\.css|\.styles\.ts)$/;
const testFilePattern = /\.(?:test|spec)\.tsx$/;
const evidenceHeading = "### Interface evidence";
const builderColumns = ["Shared component", "Built by", "Reason for more than one file"];
const continuityColumns = ["Action", "Kept", "Address and scroll", "Loading", "Moments seen"];
const emptyCellPattern = /^(?:[-–—]*|n\/a|todo|tbd)$/i;

/** Lists the changed files that draw the interface; tests do not count. */
export function findInterfaceFiles(changedFiles) {
  return changedFiles.filter(
    (path) => interfaceFilePattern.test(path) && !testFilePattern.test(path),
  );
}

function isEmpty(cell = "") {
  return emptyCellPattern.test(cell.replaceAll("`", "").trim());
}

function isReason(text = "") {
  return !isEmpty(text) && !/^`?none`?\.?$/i.test(text.trim());
}

/** Reads the lines of the evidence subsection, up to the next heading of the same or higher level. */
function readEvidenceLines(body) {
  // An example kept inside an HTML comment is not evidence.
  const lines = body
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .split(/\r?\n/)
    .map((line) => line.trim());
  const start = lines.indexOf(evidenceHeading);

  if (start === -1) {
    return null;
  }

  const following = lines.slice(start + 1);
  const end = following.findIndex((line) => /^#{1,3}\s/.test(line));

  return end === -1 ? following : following.slice(0, end);
}

function splitRow(line) {
  return line
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}

/** Returns the data rows of the table with these columns, or null when the table is missing. */
function readTable(lines, columns) {
  const header = lines.findIndex(
    (line) => line.startsWith("|") && splitRow(line).join("|") === columns.join("|"),
  );

  if (header === -1) {
    return null;
  }

  const rows = [];

  for (const line of lines.slice(header + 1)) {
    if (!line.startsWith("|")) {
      break;
    }

    const cells = splitRow(line);

    if (!cells.every((cell) => /^:?-+:?$/.test(cell))) {
      rows.push(cells);
    }
  }

  return rows;
}

function hasReasonForNone(lines, label) {
  const prefix = `- ${label}: none, because `;
  const line = lines.find((candidate) => candidate.startsWith(prefix));

  return line !== undefined && isReason(line.slice(prefix.length));
}

function validatePart(lines, { columns, label, validateRow }) {
  const rows = readTable(lines, columns) ?? [];

  if (rows.length > 0) {
    return rows.flatMap(validateRow);
  }

  if (hasReasonForNone(lines, label)) {
    return [];
  }

  return [
    `Interface evidence needs a row in the table "${columns.join(" | ")}", or the line "- ${label}: none, because <reason>".`,
  ];
}

function validateBuilderRow([component, builtBy = "", reason]) {
  if (isEmpty(component)) {
    return ["A row of the shared components has no component name."];
  }

  const files = new Set(builtBy.match(/[\w@()[\]./-]+\.tsx?\b/g));

  if (files.size === 0) {
    return [`Shared component ${component} does not name the file that builds it.`];
  }

  if (files.size > 1 && !isReason(reason)) {
    return [`Shared component ${component} is built by ${files.size} files without a reason.`];
  }

  return [];
}

function validateContinuityRow(cells) {
  const [action, kept = ""] = cells;
  const missing = continuityColumns.filter((_, index) => isEmpty(cells[index]));

  if (missing.length > 0) {
    return [`Action ${isEmpty(action) ? "without a name" : action} has no ${missing.join(", ")}.`];
  }

  if (!/^everything\.?$/i.test(kept)) {
    return [`Action ${action} does not keep the screen: Kept must be "everything".`];
  }

  return [];
}

/** Validates the interface evidence of a task pull request body against its real diff. */
export function validateInterfaceEvidence({ body, changedFiles }) {
  const interfaceFiles = findInterfaceFiles(changedFiles);

  if (interfaceFiles.length === 0) {
    return [];
  }

  const lines = readEvidenceLines(body);

  if (!lines) {
    return [
      `Missing required subsection: ${evidenceHeading}. This pull request changes ${interfaceFiles.length} interface file(s), such as ${interfaceFiles[0]}. Run the playbook skill reuse-components.`,
    ];
  }

  return [
    ...validatePart(lines, {
      columns: builderColumns,
      label: "Shared components",
      validateRow: validateBuilderRow,
    }),
    ...validatePart(lines, {
      columns: continuityColumns,
      label: "Actions that keep the screen",
      validateRow: validateContinuityRow,
    }),
  ];
}
