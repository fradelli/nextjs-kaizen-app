# Rollback

The migration keeps `plan_activation` and `import_batch` unchanged, so the previous build can still read them. Roll back by deploying the previous build; do not drop the new columns or tables while that build runs.

- The previous build reads the active nutrition plan from `plan_activation`, which still holds the activation that was current before the migration. Any activation made after the migration is only in `nutrition_plan_activation` and must be repeated if that build returns.
- Assignments, meal executions, plan IDs, and links are not rewritten.
- The previous build cannot import a nutrition plan while `workspace_id` is required on the plan tables. Do not import plans until the current build is back.

If the migration fails, it changes nothing because it runs in one transaction. Mark it rolled back with `prisma migrate resolve --rolled-back 20261221020000_nutrition_plans_per_workspace`, fix the cause it reports (`NUTRITION_PLAN_OWNER_AMBIGUOUS` or `ACTIVE_NUTRITION_PLAN_AMBIGUOUS`), and deploy again.
