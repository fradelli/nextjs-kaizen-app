import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import { findInterfaceFiles } from "./interface-evidence.mjs";
import {
  loadPlaybookIndex,
  parsePlaybookIndex,
  readChangedFiles,
  validateGovernance,
} from "./validate-governance.mjs";

const playbookIndex = `## Tasks

| ID | Status | Task | Depends on |
| --- | --- | --- | --- |
| KZ-E04-T05 | IN_PROGRESS | [Configure minimal CI](epics/E04/T05.md) | — |
| KZ-E05-T06 | CANCELLED | [Implement personal access](epics/E05/T06.md) | KZ-E05-T05 |
`;
const tasks = parsePlaybookIndex(playbookIndex);

const validBody = `## Summary

Delivers the check.

## Problem

The gate does not exist.

## Root cause

The automation was never created.

## Changes

- add the gate

## Files added or updated

- \`scripts/validate-governance.mjs\`

## Impact

### Fixed

- validates pull requests

### Not changed

- no deploy

## Validation

- [x] governance

## Notes

- Main task: \`KZ-E04-T05\`
`;

function taskPullRequest(overrides = {}) {
  return {
    pull_request: {
      base: { ref: "developer" },
      body: validBody,
      head: { ref: "claude/KZ-E04-T05-configure-minimal-ci" },
      title: "[KZ-E04-T05] ci(workflow): configure minimal CI",
      user: { login: "maintainer" },
      ...overrides,
    },
  };
}

function validate(event, changedFiles = []) {
  return validateGovernance({ changedFiles, event, tasks });
}

const interfaceFile = "src/features/training/ui/components/workout-card/workout-card.tsx";
const builderRow = `| \`WorkoutCard\` | \`${interfaceFile}\` | — |`;
const actionRow = '| "Editar" on a workout | everything | same address | no | reading, editing |';
const evidence = `### Interface evidence

| Shared component | Built by | Reason for more than one file |
| --- | --- | --- |
${builderRow}

| Action | Kept | Address and scroll | Loading | Moments seen |
| --- | --- | --- | --- | --- |
${actionRow}
`;

function withEvidence(text) {
  return validBody.replace("## Notes", `${text}\n## Notes`);
}

function validateInterface(body, changedFiles = [interfaceFile]) {
  return validate(taskPullRequest({ body }), changedFiles);
}

describe("parsePlaybookIndex", () => {
  test("reads KZ- task IDs and statuses from the tasks table", () => {
    assert.deepEqual(
      [...tasks],
      [
        ["KZ-E04-T05", "IN_PROGRESS"],
        ["KZ-E05-T06", "CANCELLED"],
      ],
    );
  });
});

describe("loadPlaybookIndex", () => {
  test("reads a local index from PLAYBOOK_INDEX_PATH", async () => {
    const directory = mkdtempSync(join(tmpdir(), "kaizen-governance-"));
    const path = join(directory, "README.md");

    try {
      writeFileSync(path, playbookIndex);
      const loaded = await loadPlaybookIndex({ PLAYBOOK_INDEX_PATH: path });

      assert.equal(loaded.get("KZ-E04-T05"), "IN_PROGRESS");
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});

describe("validateGovernance", () => {
  test("accepts a valid task pull request", () => {
    assert.deepEqual(validate(taskPullRequest()), []);
  });

  for (const ref of ["claude/KZ-E04-T05-x", "codex/KZ-E04-T05-x"]) {
    test(`accepts task branch ${ref}`, () => {
      assert.deepEqual(validate(taskPullRequest({ head: { ref } })), []);
    });
  }

  for (const ref of ["feature/KZ-E04-T05-x", "claude/E04-T05-x", "codex/E04-T05-x"]) {
    test(`rejects invalid task branch ${ref}`, () => {
      const errors = validate(taskPullRequest({ head: { ref } }));
      assert.ok(errors.some((error) => error.includes("A task branch must follow")));
    });
  }

  test("rejects the legacy title format without the KZ- prefix", () => {
    const errors = validate(
      taskPullRequest({ title: "[E04-T05] ci(workflow): configure minimal CI" }),
    );

    assert.ok(errors.some((error) => error.includes("[KZ-E00-T00] type(scope): summary")));
  });

  test("rejects a mismatch between branch and title and an unknown task", () => {
    const errors = validate(
      taskPullRequest({ title: "[KZ-E04-T06] ci(workflow): configure minimal CI" }),
    );

    assert.ok(errors.some((error) => error.includes("Task ID differs")));
    assert.ok(errors.some((error) => error.includes("KZ-E04-T06 is not in the playbook index")));
  });

  test("rejects a cancelled task", () => {
    const errors = validate(
      taskPullRequest({
        body: validBody.replace("KZ-E04-T05", "KZ-E05-T06"),
        head: { ref: "claude/KZ-E05-T06-personal-access" },
        title: "[KZ-E05-T06] feat(auth): add personal access",
      }),
    );

    assert.ok(errors.some((error) => error.includes("KZ-E05-T06 is CANCELLED")));
  });

  test("rejects a missing required section", () => {
    const errors = validate(taskPullRequest({ body: validBody.replace("## Problem", "Problem") }));

    assert.ok(errors.some((error) => error.includes("## Problem")));
  });

  test("rejects template placeholders", () => {
    const errors = validate(
      taskPullRequest({
        body: validBody.replace("- add the gate", "- replace with the real changes"),
      }),
    );

    assert.ok(errors.some((error) => error.includes("placeholder")));
  });

  test("accepts a valid promotion with a merge commit", () => {
    const body = validBody
      .replace("- add the gate", "- Source commit: `0123456789abcdef0123456789abcdef01234567`")
      .replace(
        "- Main task: `KZ-E04-T05`",
        "- Main task: `KZ-E04-T05`\n- Merge method: merge commit; never squash in a promotion",
      );
    const event = taskPullRequest({
      base: { ref: "staging" },
      body,
      head: { ref: "developer" },
      title: "[KZ-E04-T05] chore(release): promote developer to staging",
    });

    assert.deepEqual(validate(event), []);
  });

  test("rejects a jump from developer to master", () => {
    const errors = validate(
      taskPullRequest({
        base: { ref: "master" },
        head: { ref: "developer" },
        title: "[KZ-E04-T05] chore(release): promote developer to master",
      }),
    );

    assert.ok(errors.some((error) => error.includes("Invalid promotion direction")));
  });

  test("accepts Dependabot only against developer", () => {
    const dependabot = {
      body: "",
      head: { ref: "dependabot/npm_and_yarn/react-20" },
      title: "build(deps): bump react from 19 to 20",
      user: { login: "dependabot[bot]" },
    };

    assert.deepEqual(validate(taskPullRequest(dependabot)), []);

    const errors = validate(taskPullRequest({ ...dependabot, base: { ref: "staging" } }));

    assert.ok(errors.some((error) => error.includes("only against developer")));
  });
});

describe("interface evidence", () => {
  test("counts only interface files under src, without tests", () => {
    const interfaceFiles = [interfaceFile, "src/a/a.module.css", "src/a/a.styles.ts"];

    assert.deepEqual(
      findInterfaceFiles([
        ...interfaceFiles,
        "src/a/a.test.tsx",
        "src/a/a.component.test.tsx",
        "src/a/a.ts",
        "src/app/globals.css",
        "tests/a.tsx",
      ]),
      interfaceFiles,
    );
  });

  test("refuses an interface change without the evidence", () => {
    const errors = validateInterface(validBody);

    assert.equal(errors.length, 1);
    assert.match(errors[0], /Missing required subsection: ### Interface evidence/);
  });

  test("accepts complete evidence, also with CRLF line endings", () => {
    assert.deepEqual(validateInterface(withEvidence(evidence)), []);
    assert.deepEqual(validateInterface(withEvidence(evidence).replaceAll("\n", "\r\n")), []);
  });

  test("asks nothing when no interface file changed", () => {
    assert.deepEqual(validateInterface(validBody, ["src/a/a.ts", "src/a/a.test.tsx"]), []);
  });

  test("accepts an explicit reason for each part and refuses an empty one", () => {
    const none = (reason) => `### Interface evidence

- Shared components: none, because ${reason}
- Actions that keep the screen: none, because ${reason}
`;

    assert.deepEqual(validateInterface(withEvidence(none("only a color token changed"))), []);
    assert.equal(validateInterface(withEvidence(none(""))).length, 2);
    assert.equal(validateInterface(withEvidence(none("—"))).length, 2);
  });

  for (const [name, removed, message] of [
    ["the builder rows", builderRow, /Shared component \| Built by/],
    ["the action rows", actionRow, /Action \| Kept/],
  ]) {
    test(`refuses evidence without ${name}`, () => {
      const errors = validateInterface(withEvidence(evidence.replace(removed, "")));

      assert.equal(errors.length, 1);
      assert.match(errors[0], message);
    });
  }

  test("ignores evidence inside an HTML comment", () => {
    const errors = validateInterface(withEvidence(`<!--\n${evidence}\n-->`));

    assert.match(errors[0], /Missing required subsection/);
  });

  test("requires the file that builds a component, and a reason for more than one", () => {
    const twoFiles = (reason) =>
      evidence.replace(builderRow, `| Card | \`src/a.tsx\`, \`src/b.tsx\` | ${reason} |`);

    assert.match(
      validateInterface(withEvidence(evidence.replace(`\`${interfaceFile}\``, "one file")))[0],
      /does not name the file/,
    );
    assert.match(validateInterface(withEvidence(twoFiles("—")))[0], /2 files without a reason/);
    assert.match(validateInterface(withEvidence(twoFiles("none")))[0], /2 files without a reason/);
    assert.deepEqual(validateInterface(withEvidence(twoFiles("KZ-E06-T65 joins them"))), []);
  });

  test("refuses an action that is not measured or that replaces the screen", () => {
    const unmeasured = evidence.replace("same address | no |", "| |");
    const replaced = evidence.replace("| everything |", "| everything but the title |");

    assert.match(validateInterface(withEvidence(unmeasured))[0], /Address and scroll, Loading/);
    assert.match(validateInterface(withEvidence(replaced))[0], /does not keep the screen/);
  });

  test("does not ask Dependabot or a promotion for evidence", () => {
    const dependabot = taskPullRequest({
      body: "",
      head: { ref: "dependabot/npm_and_yarn/react-20" },
      title: "build(deps): bump react from 19 to 20",
      user: { login: "dependabot[bot]" },
    });
    const promotion = taskPullRequest({
      base: { ref: "staging" },
      body: `${validBody}- Source commit: \`${"a".repeat(40)}\`
- Merge method: merge commit; never squash in a promotion
`,
      head: { ref: "developer" },
      title: "[KZ-E04-T05] chore(release): promote developer to staging",
    });

    assert.deepEqual(validate(dependabot, [interfaceFile]), []);
    assert.deepEqual(validate(promotion, [interfaceFile]), []);
  });
});

describe("readChangedFiles", () => {
  test("lists both sides of a rename and fails when the range does not exist", () => {
    const cwd = mkdtempSync(join(tmpdir(), "kaizen-governance-diff-"));
    const git = (...args) =>
      execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], {
        cwd,
        stdio: "pipe",
      });
    const commit = (message) => {
      git("add", "-A");
      git("-c", "core.hooksPath=no-hooks", "commit", "-m", message);
    };

    try {
      git("init");
      mkdirSync(join(cwd, "src"));
      writeFileSync(join(cwd, "src/a.tsx"), "export const a = 1;\n");
      commit("first");
      git("mv", "src/a.tsx", "src/ação.tsx");
      commit("second");

      assert.deepEqual(
        readChangedFiles({ cwd, environment: { GOVERNANCE_DIFF_RANGE: "HEAD^1..HEAD" } }).sort(),
        ["src/a.tsx", "src/ação.tsx"],
      );
      assert.throws(() =>
        readChangedFiles({ cwd, environment: { GOVERNANCE_DIFF_RANGE: "missing..HEAD" } }),
      );
    } finally {
      rmSync(cwd, { force: true, recursive: true });
    }
  });
});
