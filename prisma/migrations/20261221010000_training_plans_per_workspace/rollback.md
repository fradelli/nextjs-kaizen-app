# Rollback

The migration keeps `plan_activation` unchanged, so the previous build can still read it. Roll back by deploying the previous build; do not drop the new columns or tables while that build runs.

- The previous build reads the active training plan from `plan_activation`, which still holds the activation that was current before the migration. Any activation made after the migration is only in `training_plan_activation` and must be repeated if that build returns.
- Recorded workouts, plan IDs, and links are not rewritten, so the previous build opens them as before.
- The previous build cannot save or import a training plan while `workspace_id` is required on the plan tables. Do not save or import plans until the current build is back.

If the migration fails, it changes nothing because it runs in one transaction. Mark it rolled back with `prisma migrate resolve --rolled-back 20261221010000_training_plans_per_workspace`, fix the cause it reports (`TRAINING_PLAN_OWNER_AMBIGUOUS`, `ACTIVE_TRAINING_PLAN_AMBIGUOUS`, or `TRAINING_PLAN_NAME_WITHOUT_PLAN`), and deploy again.
