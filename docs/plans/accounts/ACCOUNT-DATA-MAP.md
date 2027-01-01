# Kaizen account data map

- **Type:** Plan.
- **Area:** Accounts and data.
- **Related tasks:** [KZ-E17-T07](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T07-map-account-data.md), [KZ-E17-T04](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T04-link-workspaces-to-accounts.md), [KZ-E17-T05](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T05-require-session-for-workspace-data.md).

States who owns each table and each `data/` source, what a new account starts with, and what must still change for accounts.

**Approval:** the owner approved this map on 2026-12-21, only for the decisions marked approved under "Pending decisions". Everything else that is not a fact or a dated owner decision is a proposal.

**Base:** first read on 2026-12-21, on `developer` at `7433cbd`. Verified again on 2026-12-25, on `developer` at `f7ac104`, after KZ-E17-T08, KZ-E17-T09, KZ-E07-T01 to KZ-E07-T03, KZ-E07-T06, and KZ-E06-T32. The schema, the migrations, and the code were read. No database was opened, so the number of rows in each table, and whether the owner's database has these migrations, are unknown.

## Summary

- The schedule, the workout and meal records, and the training and nutrition plans belong to a workspace. The database rejects a record that points to the plan of another workspace.
- Each workspace has at most one active training plan and one active nutrition plan. A workspace without one has none, and never sees the plan of another workspace.
- The exercise library, the exercise and equipment catalog, and the sports hold no personal data. They stay shared.
- `ImportBatch`, `PlanActivation`, and `PairingRateLimit` serve no account. They leave with the import from the repository.
- No table is linked to an account yet. Every page and action still uses the fixed workspace, until [KZ-E17-T04](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T04-link-workspaces-to-accounts.md) and [KZ-E17-T05](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T05-require-session-for-workspace-data.md).

No table needs a new `workspace_id` before KZ-E17-T04 creates a second workspace.

## Decisions this map follows

- 2026-12-10, owner: the imported training and nutrition plans stop existing, and so does the import from the files under `data/`.
- 2026-12-14, owner: training plans live in the database, and nothing is controlled by JSON.
- 2026-12-14, owner: the first sign-in of the owner's Google account receives the existing workspace. Every other new account receives a new, empty one. See [Google sign-in and hosting](../../decisions/GOOGLE-SIGN-IN-AND-HOSTING.md).
- 2026-12-22, owner: plans are never imported. People write them in the app. No file import replaces the one from the repository, so KZ-E09-T12 and KZ-E06-T21 are cancelled.
- Existing rule: every personal table has `workspace_id` and a unique `(workspace_id, id)`. See the [data model](../../architecture/DATA-MODEL.md).

## Owners

- **Workspace:** each row belongs to one workspace.
- **Shared:** the same rows serve every account. No account can change them.
- **Owner only:** content of the first owner, kept in the repository as if it were product data.
- **System:** control data of the import or of a check.

## Tables

"New account" is what the table holds for an account on its first sign-in. "None" under "Change needed" means that the table is ready for a second account.

### Platform

| Model | Owner today | Owner after | New account | Change needed |
| --- | --- | --- | --- | --- |
| `Workspace` | One fixed row, no account | Workspace | One new row | KZ-E17-T04 links it to an account |
| `ImportBatch` | System | Removed | Nothing | KZ-E12-T26 drops it after the plans and the library stop using it |
| `PlanActivation` | System: the old active plan per environment, which the app no longer reads or writes | Removed | Nothing | KZ-E12-T26 drops it |
| `PairingRateLimit` | Workspace, used only by the backup check | Removed | Nothing | KZ-E12-T26 drops it; the sign-in decision does not reuse it |

### Training plans and exercise library

| Model | Owner today | Owner after | New account | Change needed |
| --- | --- | --- | --- | --- |
| `ExerciseDefinition` | Shared, tied to two import batches | Shared on purpose | The same exercises | KZ-E12-T25 keeps it as a product seed without `ImportBatch` |
| `TrainingPlanVersion` | Workspace | Workspace | Empty | KZ-E12-T26 removes its optional link to `ImportBatch` |
| `TrainingSessionDefinition` | Workspace | Workspace | Empty | None |
| `TrainingExerciseDefinition` | Workspace; its exercise is shared | Workspace | Empty | None |
| `TrainingSetPrescription` | Workspace | Workspace | Empty | None |
| `TrainingPlan` | Workspace | Workspace | Empty | None |
| `TrainingPlanName` | Workspace | Workspace | Empty | None |
| `TrainingSessionName` | Workspace | Workspace | Empty | None |
| `TrainingPlanActivation` | Workspace: one active plan each | Workspace | Empty | None |
| `TrainingPlanSaveReceipt` | Workspace | Workspace | Empty | None |

KZ-E17-T08 gave the plan content its workspace, and created `TrainingPlanActivation`.

### Workout records

| Model | Owner today | Owner after | New account | Change needed |
| --- | --- | --- | --- | --- |
| `DailyTrainingAssignment` | Workspace | Workspace | Empty | None |
| `TrainingDayActivity` | Workspace | Workspace | Empty | None |
| `TrainingActivityExecutionInterval` | Workspace | Workspace | Empty | None |
| `TrainingActivityExerciseExecution` | Workspace | Workspace | Empty | None |
| `TrainingActivitySetExecution` | Workspace | Workspace | Empty | None |
| `TrainingExecution` | Workspace, old format | Workspace | Empty | None |
| `TrainingExerciseExecution` | Workspace, old format | Workspace | Empty | None |
| `TrainingSetExecution` | Workspace, old format | Workspace | Empty | None |

The app no longer writes the three old-format tables. Migration `20260919040000` copied their rows to the activity tables. The read of a workout day still loads them with the assignment, and saving a plan checks `TrainingExerciseExecution` before it reuses a version. This map keeps them, because removing them is not needed for accounts.

### Nutrition

| Model | Owner today | Owner after | New account | Change needed |
| --- | --- | --- | --- | --- |
| `NutritionPlanVersion` | Workspace | Workspace | Empty | KZ-E12-T26 removes its optional link to `ImportBatch` |
| `NutritionDayTypeDefinition` | Workspace | Workspace | Empty | None |
| `MealDefinition` | Workspace | Workspace | Empty | None |
| `NutritionDayTypeMeal` | Workspace | Workspace | Empty | None |
| `MealOptionDefinition` | Workspace | Workspace | Empty | None |
| `NutritionPlan` | Workspace | Workspace | Empty | None |
| `NutritionPlanActivation` | Workspace: one active plan each | Workspace | Empty | None |
| `NutritionPlanSaveReceipt` | Workspace | Workspace | Empty | None |
| `DailyNutritionAssignment` | Workspace | Workspace | Empty | None |
| `MealExecution` | Workspace | Workspace | Empty | None |
| `MealExecutionReceipt` | Workspace | Workspace | Empty | None |

KZ-E17-T09 gave the plan content its workspace, and created `NutritionPlan` and `NutritionPlanActivation`. KZ-E07-T06 and KZ-E07-T03 created the two receipts.

### Catalog

No screen reads these tables yet. `scripts/seed-catalog.mjs` fills them.

| Model | Owner today | Owner after | New account | Change needed |
| --- | --- | --- | --- | --- |
| `CatalogEquipment` | Shared | Shared on purpose | The same rows | None |
| `CatalogExercise` | Shared | Shared on purpose | The same rows | None |
| `CatalogExerciseAlias` | Shared | Shared on purpose | The same rows | None |
| `CatalogRequirement` | Shared | Shared on purpose | The same rows | None |
| `CatalogImport` | Shared, seed control | Shared on purpose | The same rows | None |
| `CatalogSport` | Shared | Shared on purpose | The same rows | None |

### Schedule

| Model | Owner today | Owner after | New account | Change needed |
| --- | --- | --- | --- | --- |
| `AgendaTag` | Workspace | Workspace | The two system tags | KZ-E17-T04 creates them with the workspace; today a new workspace gets them only when its first list is created |
| `TodoList` | Workspace | Workspace | Empty; the Inbox appears on first use | None |
| `Todo` | Workspace | Workspace | Empty | None |
| `TodoPlacementVersion` | Workspace | Removed | None | Unused since KZ-E12-T43, which also drops the table |
| `AgendaActivity` | Workspace | Workspace | Empty | None |
| `TodoReservation` | Workspace | Workspace | Empty | None |
| `AgendaActivityRevision` | Workspace | Removed | None | Unused since KZ-E12-T43, which also drops the table |
| `TodoRevision` | Workspace | Removed | None | Unused since KZ-E12-T43, which also drops the table |
| `TodoReservationRevision` | Workspace | Removed | None | Unused since KZ-E12-T43, which also drops the table |
| `AgendaMutationReceipt` | Workspace | Workspace | Empty | None |

## Keys between tables

Every foreign key from one workspace table to another includes `workspace_id`. This covers the schedule, the plans and their content, the active plans, the names, the receipts, and the workout and meal records. The only keys of a workspace table that leave the workspace point to `Workspace` itself, to the shared `ExerciseDefinition`, and to `ImportBatch`.

The rule of a unique `(workspace_id, id)` holds for every table that another table refers to by its ID alone. Plan content uses a longer key that also names the version, and plan identities use `(workspace_id, plan_id)`. Set prescriptions, the meals of a day type, names, receipts, revisions, and active plans have no such key, because no table refers to them.

| Rule | Unique key |
| --- | --- |
| Two workspaces may hold the same plan ID and version | `(workspace_id, plan_id, version)` in `training_plan_version` and `nutrition_plan_version` |
| One plan identity per workspace | `(workspace_id, plan_id)` in `training_plan` and `nutrition_plan` |
| One active plan per workspace | `workspace_id` where `superseded_at` is null, in `training_plan_activation` and `nutrition_plan_activation` |

The active-plan indexes are partial and exist only in the migrations, because the Prisma models do not declare them.

`import_batch_id` is unique in each version table, so one imported file can belong to one workspace only. This is one more reason why the import cannot serve a second account.

## Sources under `data/`

| Source | Content | Owner today | Change needed |
| --- | --- | --- | --- |
| `data/active.json` | Training plan pointer; it no longer activates a plan | Owner only | KZ-E06-T34 removes it |
| `data/plans/2026-08-performance-v1.json` | Training plan | Owner only | KZ-E06-T34 removes the file; the database copy belongs to a workspace |
| `data/plans/2026-08-performance-v2.json` | Training plan | Owner only | Same |
| `data/plans/2026-09-training-v1.json` | Training plan | Owner only | Same |
| `data/plans/2026-09-training-v1-1.json` | Training plan named by `data/active.json` | Owner only | Same |
| `data/schedule.json` | Weekly schedule | Owner only | The import copies it to the version of the plan named by `data/active.json`; KZ-E06-T34 removes the file |
| `data/reviews/2026-08-review.json` | Training review | Owner only | KZ-E06-T34 removes it |
| `data/reviews/2026-09-training-review.json` | Training review | Owner only | KZ-E06-T34 removes it |
| `data/training-execution-metadata.json` | How each exercise is measured, plus the workouts of the owner's plans | Mixed | KZ-E06-T34 removes the workouts; KZ-E12-T25 keeps the exercise part in the library seed |
| `data/exercises.json` | Exercise library, 64 exercises | Shared | KZ-E12-T25 keeps it as a product seed; every exercise has a footvolley note, which that task reviews for a shared library |
| `data/catalogs/equipamentos.json` | Equipment catalog | Shared | None |
| `data/catalogs/exercicios.json` | Exercise catalog | Shared | None |
| `data/catalogs/revisao.json` | Catalog review; the seed does not read it | Shared | None |
| `data/nutrition/active.json` | Nutrition plan pointer; the import uses it only when the workspace has no active nutrition plan | Owner only | KZ-E12-T26 removes it |
| `data/nutrition/plans/2026-09-personal-v1.json` | Nutrition plan | Owner only | KZ-E12-T26 removes the file; the database copy belongs to a workspace |
| `data/nutrition/reviews/e02-t03-review-metadata.json` | Nutrition review | Owner only | KZ-E12-T26 removes it |
| `data/profile.json` | Personal profile; no app code reads it | Owner only | KZ-E12-T26 removes it |
| `data/CLAUDE.md` | Agent instructions, not data | Repository | KZ-E12-T26 rewrites it for the sources that stay |

Deleting a file does not remove it from the Git history of this public repository. Rewriting the history is not planned here.

## What a new account starts with

| Area | First sign-in |
| --- | --- |
| Schedule | Empty calendar, the two system tags, and an Inbox that appears on first use |
| Workouts | No activity, no assignment, and no history |
| Training plans | No plan, no active plan, and no weekly schedule. No screen creates a training plan until KZ-E06-T31 |
| Nutrition | No plan, no active plan, and no meal record. The nutrition plan list offers to create a plan |
| Catalog | The shared exercise library, exercise and equipment catalog, and sports |

A training plan written in the app has no weekly schedule, and no screen creates one. A plan that was imported with a weekly schedule keeps it when edited in the app. Until KZ-E06-T35, only those plans place workouts on the calendar by themselves.

## Where the owner's plans and history move

Done by the migrations of KZ-E17-T08 and KZ-E17-T09:

1. Each migration stops when there are plans and not exactly one workspace, or when the environments name different active plans.
2. Each plan row receives that workspace. No row changes its ID, so every workout and meal record keeps pointing to the same plan content.
3. Each imported plan gets one plan identity. Its current version is the active one, or the newest when none is active. Older versions stay for the records that use them.
4. The active plan moves to the workspace with its activation date.
5. The nutrition content that existed only in `ImportBatch` is copied to the plan version: carbohydrate modules, food preferences, use policy, approval, and unknowns.
6. The content of a training plan version that a record uses cannot be deleted, imported or not. The content of a nutrition plan version can never be deleted.

A plan deleted in the app is only hidden (KZ-E06-T32). Its rows stay in the workspace for the records that use them.

Still to do: before the JSON files and the import tables go, a backup is taken and restored. Rows and links are then compared, as [Data source transition](../../decisions/DATA-SOURCE-TRANSITION.md) requires.

## Nutrition plans

Nutrition uses the same shape as training: a plan with a name in a workspace, its content, and one active plan. The energy range, the carbohydrate modules, and the professional status are optional since KZ-E17-T09, because a person writing a simple plan may have none of these. An absent value is shown as absent and never estimated.

The app creates, edits, and activates nutrition plans, shows the diet of the day, and records meals in the workspace (KZ-E07-T06 and KZ-E07-T01 to KZ-E07-T03). The remaining nutrition tasks affect accounts as follows:

| Task | Effect |
| --- | --- |
| KZ-E07-T04 | Shows the notices stored with the plan, not the JSON files; a plan written by the person has no review |
| KZ-E07-T05 | Tests that two workspaces do not see each other's plan and records |
| KZ-E07-T07, new | Adds a food table, shared by every account and read-only in the app |
| KZ-E07-T08, new | Links the foods of a workspace plan to that shared table |

## Code that assumes one workspace

Generated Prisma files are left out.

### Fixed workspace

KZ-E17-T05 replaces the application uses.

| File | Use |
| --- | --- |
| `src/lib/security/workspace.ts` | Defines `resolveFixedWorkspace` |
| `src/lib/env/server.ts` | Reads `PERSONAL_WORKSPACE_ID` |
| `src/app/nutrition/nutrition-day-actions.ts` | Meal records |
| `src/app/programs/nutrition/nutrition-plan-actions.ts` | Nutrition plan writes |
| `src/app/programs/training-plan-actions.ts` | Training plan writes |
| `src/app/workout/workout-run-actions.ts` | Starting and changing a running workout |
| `src/app/workout/schedule-actions.ts` | Schedule writes |
| `src/app/workout/training-actions.ts` | Workout writes |
| `src/features/nutrition/data/nutrition-day-queries.ts` | Diet reads |
| `src/features/nutrition/data/nutrition-plan-queries.ts` | Nutrition plan reads |
| `src/features/schedule/data/query-calendar-page.ts` | Schedule reads |
| `src/features/schedule/data/query-schedule-day.ts` | Schedule reads |
| `src/features/training/data/query-training-calendar.ts` | Workout calendar reads |
| `src/features/training/data/training-queries.ts` | Workout and plan reads |
| `scripts/ensure-fixed-workspace.ts` | Creates the fixed workspace; KZ-E17-T04 decides if local setup still needs it |
| `scripts/import-versioned-plan-definitions.ts` | Imports the plans into the fixed workspace; KZ-E12-T26 removes it |

Tests that use it: `src/app/programs/training-plan-actions.test.ts`, `src/app/programs/nutrition/nutrition-plan-actions.test.ts`, `src/features/training/data/training-queries.test.ts`, `src/lib/security/workspace.test.ts`, and `src/lib/env/server.test.ts`. The `Build` job of `.github/workflows/ci.yml` and `playwright.schedule.config.ts` set the variable.

### Old active plan per environment

No app code reads or writes `PlanActivation`. Only two checks still use it:

| File | Use | Change needed |
| --- | --- | --- |
| `src/features/backup-restore-validation/data/create-recovery-canary.ts` | Writes one synthetic row, so that the backup check covers the table | KZ-E12-T26 |
| `src/features/persisted-data-integrity/data/prisma-persisted-data-reader.ts` | Reads every row | KZ-E12-T26 |

`src/components/shared/plan-activate-dialog/plan-activate-dialog.tsx` also matches a search for `planActivation`, but only as the name of its messages.

### Import and checks

| Code | How it treats workspaces | Change needed |
| --- | --- | --- |
| `src/features/plan-definition-import/` | Writes the plans of `data/` to one workspace. It never changes the active training plan | KZ-E06-T34 removes the training part, and KZ-E12-T26 the rest |
| `src/features/persisted-data-integrity/` | Reads the plans of every workspace and compares the imported ones with Git. It accepts an active training plan only when its version was imported, so one written or edited in the app is reported as a mismatch | KZ-E06-T34 ends the training comparison, and KZ-E12-T26 the rest |
| `src/features/backup-restore-validation/` | Compares every table of the database, whatever the workspace. Its source data comes from the import | KZ-E06-T34 and KZ-E12-T26 replace the source data |

## Planned changes

Task status lives only in the [roadmap](https://github.com/fradelli/playbook/blob/main/projects/kaizen/README.md). The tasks marked new come from this map or from the nutrition rules of 2026-12-22. Their content and priorities are proposals.

| Order | Task | Change | Depends on | Priority |
| --- | --- | --- | --- | --- |
| Done | KZ-E17-T08 | Training plans and the active plan per workspace | KZ-E17-T07 | — |
| Done | KZ-E17-T09 | Nutrition plans and the active plan per workspace | KZ-E17-T07 | — |
| Done | KZ-E07-T06 | Nutrition plans created and edited in the app | KZ-E17-T09 | — |
| 1 | KZ-E17-T04 | Accounts, new workspaces, and system tags | KZ-E17-T03, KZ-E17-T07, KZ-E17-T08, KZ-E17-T09 | `P1` |
| 2 | KZ-E17-T05 | Session required in every entry point | KZ-E17-T03, KZ-E17-T04 | `P1` |
| 3 | KZ-E06-T34 | End of the training JSON files | KZ-E06-T29, KZ-E06-T31, KZ-E17-T08 | `P1` |
| 3 | KZ-E06-T35, new | Weekly schedule of a plan edited in the app | KZ-E06-T31, KZ-E17-T08 | `P2`, proposed |
| 3 | KZ-E07-T07, new | Shared food table | KZ-E05-T05 | `P2`, proposed |
| 4 | KZ-E07-T08, new | Foods of a nutrition plan linked to the shared table | KZ-E07-T06, KZ-E07-T07 | `P2`, proposed |
| 4 | KZ-E12-T25, new | Exercise library as a shared seed | KZ-E06-T34 | `P2`, proposed |
| 5 | KZ-E12-T26, new | End of the repository import and its tables | KZ-E06-T34, KZ-E07-T06, KZ-E12-T25, KZ-E17-T09 | `P2`, proposed |

## Pending decisions

| Decision | Recommendation | Status |
| --- | --- | --- |
| Approve the owner of each table and source | Approve | Approved, 2026-12-21 |
| Keep the exercise library and the catalog shared, loaded from files in the repository | Yes. They are product data, not a personal plan | Approved, 2026-12-21 |
| Move nutrition to the workspace before accounts exist | Yes. With one workspace, there is no doubt about who owns each row | Approved, 2026-12-21 |
| Create and edit nutrition plans in the app (KZ-E07-T06) | Yes, `P2`, with the other nutrition tasks | Approved, 2026-12-21 |
| Make the energy range, modules, and professional status optional | Yes. The app must not invent them | Approved, 2026-12-21 |
| Start a new account, and an empty database, without plans | Yes. Tests create their own data. This also answers the open question of KZ-E06-T34 | Decided for new accounts on 2026-12-14; the empty database is pending |
| Plan the editing of the weekly schedule (KZ-E06-T35) | Yes. Without it, a plan made in the app never fills the calendar | Pending |
| Delete the personal JSON files after the move | Yes. A verified backup comes first | Pending |

The approval of 2026-12-21 came before five tables existed: `TrainingPlanActivation`, `NutritionPlan`, `NutritionPlanActivation`, `NutritionPlanSaveReceipt`, and `MealExecutionReceipt`. They follow the approved rule that plans and records belong to the workspace. The content of KZ-E12-T25, KZ-E12-T26, KZ-E07-T07, and KZ-E07-T08, and the proposed priorities, are also pending.

## Not covered

- Drafts kept on the device: KZ-E17-T06.
- The tables for accounts and sessions, which do not exist yet: [Google sign-in and hosting](../../decisions/GOOGLE-SIGN-IN-AND-HOSTING.md) lists them.
- Account deletion and data export have no task, and public sign-up waits for them. The delete rules and history triggers of the database block the removal of a workspace, so that task will need its own design.

## Evidence and next action

- On 2026-12-25, every model of `prisma/models/`, every versioned file of `data/`, and every use of `resolveFixedWorkspace`, `PERSONAL_WORKSPACE_ID`, and `planActivation` in `src/` and `scripts/` was compared with this map.
- Next: the owner answers the pending decisions. KZ-E17-T04 waits for the sign-in of KZ-E17-T03.
