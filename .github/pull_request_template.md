<!--
Title: [KZ-E00-T00] <type>(<scope>): <short summary>
Standard: https://github.com/fradelli/playbook/blob/main/standards/general/pull-requests.md
Keep the headings and their order. Replace every example.
Promotions: .github/PULL_REQUEST_TEMPLATE/release-promotion.md
-->

## Summary

Describe what this pull request delivers and where it stops.

## Problem

Explain the need or gap it addresses.

## Root cause

Explain why the repository needed this change.

## Changes

- replace with the real changes

## Files added or updated

- `replace/with/real/path`

## Impact

### Fixed

- replace with the real result

### Not changed

- replace with what stayed out of scope

## Validation

- [ ] governance (`Governance`)
- [ ] quality (`Quality`)
- [ ] tests (`Test`)
- [ ] data integrity (`Data integrity`)
- [ ] build (`Build`)
- [ ] dependency audit (`Dependency audit`)
- [ ] semantic review against `docs/architecture/TARGET-ARCHITECTURE.md`
- [ ] manual validation done

### Interface evidence

<!--
Required when the diff changes a .tsx, .module.css, or .styles.ts file under src, except tests.
Remove this subsection otherwise. Format: docs/delivery/PULL-REQUEST-STANDARD.md
Without a shared component: "- Shared components: none, because <reason>"
Without an action that keeps the screen: "- Actions that keep the screen: none, because <reason>"
-->

| Shared component    | Built by            | Reason for more than one file |
| ------------------- | ------------------- | ----------------------------- |
| `REPLACE_BEFORE_PR` | `REPLACE_BEFORE_PR` | —                             |

| Action            | Kept       | Address and scroll | Loading | Moments seen      |
| ----------------- | ---------- | ------------------ | ------- | ----------------- |
| REPLACE_BEFORE_PR | everything | REPLACE_BEFORE_PR  | no      | REPLACE_BEFORE_PR |

## Notes

- Main task: `KZ-E00-T00`
- Related tasks: none
- Limitations or checks not applicable: none
- Branch cleanup after merge: enabled
