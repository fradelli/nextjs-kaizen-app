# Pull request standard

- **Type:** Guide.
- **Area:** Governance.
- **Related tasks:** [KZ-E00-T17](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E00-repository-governance/T17-point-repository-to-playbook.md) and [KZ-E12-T42](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E12-code-health/T42-add-interface-evidence-check.md).

Kaizen follows the playbook [pull request standard](https://github.com/fradelli/playbook/blob/main/standards/general/pull-requests.md) for titles, branches, commits, body sections, and merge methods. This page lists only what Kaizen adds. The executable contract is `scripts/validate-governance.mjs`, which runs in the `Governance` CI job.

## Task IDs

- Titles and branches use `KZ-` IDs: `[KZ-E00-T17] docs(governance): point the repository to the playbook` on `claude/KZ-E00-T17-point-repository-to-playbook`.
- The ID must exist in the public [Kaizen index](https://github.com/fradelli/playbook/blob/main/projects/kaizen/README.md) and must not be `CANCELLED`. CI reads the index from GitHub; locally, set `PLAYBOOK_INDEX_PATH` to the clone.
- The body declares the same ID under `Notes` as ``- Main task: `KZ-E00-T17` ``.
- Task branches use `claude/KZ-<ID>-short-description` for Claude Code or `codex/KZ-<ID>-short-description` for Codex. The validator rejects other prefixes and IDs without `KZ-`.

## Direction and merge

| Base | Accepted head | Method |
| --- | --- | --- |
| `developer` | valid task branch, or a `dependabot/` branch with a `build(deps)` title | squash |
| `staging` | `developer` | merge commit |
| `master` | `staging` | merge commit |

Protected branches never flow back to `developer`.

## Interface evidence

A pull request to `developer` that changes a `.tsx`, `.module.css`, or `.styles.ts` file under `src`, except tests, carries the evidence of the playbook [component reuse standard](https://github.com/fradelli/playbook/blob/main/standards/frontend/component-reuse.md#evidence). Collect it with steps 6 to 8 of [reuse-components](https://github.com/fradelli/playbook/blob/main/docs/agents/workflows/reuse-components.md). The validator reads the changed files from the Git diff. Dependabot and promotions are exempt.

Put it under `Validation`, with these headings and columns:

```markdown
### Interface evidence

| Shared component | Built by | Reason for more than one file |
| --- | --- | --- |
| `PlanList` | `src/components/shared/plan-list/plan-list.tsx` | — |

| Action | Kept | Address and scroll | Loading | Moments seen |
| --- | --- | --- | --- | --- |
| "Editar" on a workout | everything | same address, same scroll | no | reading, editing |
```

- List every shared component that the change touches, with the path of each file that builds it. More than one file needs a reason.
- Add one measured row for each action that keeps the screen, and fill every cell. The validator refuses a row unless `Kept` is `everything`.
- When a part does not apply, replace its table with `- Shared components: none, because <reason>` or `- Actions that keep the screen: none, because <reason>`.
- The validator checks that the evidence is present and complete. The reviewer checks that it is true.

To check a body before opening the pull request, commit the change and run `pnpm governance <event.json>`. It compares the branch with `origin/developer`; set `GOVERNANCE_DIFF_RANGE` to use another range.

## Promotions

- Use `.github/PULL_REQUEST_TEMPLATE/release-promotion.md`.
- Title: `[KZ-E00-T00] chore(release): promote developer to staging` or `promote staging to master`.
- The body declares ``- Source commit: `<full SHA>` `` and `- Merge method: merge commit; never squash in a promotion`, plus the environment, preview evidence, and rollback.

## Validation commands

- Documentation: `pnpm docs:check` and `git diff --check`.
- Application: `pnpm run ci`.
- Data or database: `pnpm run ci`, plus `pnpm data:check`, idempotent import, and migration checks.
- Release: the full CI of the promoted SHA plus a smoke test of the environment.
