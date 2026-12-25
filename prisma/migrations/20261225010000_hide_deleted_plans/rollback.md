# Rollback of 20261225010000_hide_deleted_plans

Deploy the previous build and keep the new columns. The previous build does not read them, so
every plan deleted with this version shows again in the lists. Nothing else changes, and no row was
removed.

Drop the columns only when nobody needs to know which plans were deleted. Check first:

```sql
SELECT 'training' AS kind, count(*) FROM "training_plan" WHERE "deleted_at" IS NOT NULL
UNION ALL
SELECT 'nutrition', count(*) FROM "nutrition_plan" WHERE "deleted_at" IS NOT NULL;
```

If both counts are zero, or the deleted plans may show again, run in one transaction, with the app
stopped:

```sql
BEGIN;
ALTER TABLE "training_plan" DROP COLUMN "deleted_at";
ALTER TABLE "nutrition_plan" DROP COLUMN "deleted_at";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261225010000_hide_deleted_plans';
COMMIT;
```
