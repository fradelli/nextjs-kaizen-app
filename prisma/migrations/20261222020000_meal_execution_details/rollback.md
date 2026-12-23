# Rollback of 20261222020000_meal_execution_details

The migration only adds. Rolling it back drops what meals recorded since then hold beyond the
status, option, description, and comment: the chosen option of a meal that was not followed as
planned, the foods as eaten, and the repeat-safe receipts. Export them first if they matter.

Run in one transaction, with the app stopped:

```sql
BEGIN;
DROP TRIGGER "history_delete" ON "meal_execution_receipt";
DROP TABLE "meal_execution_receipt";
DROP INDEX "meal_execution_i4";
ALTER TABLE "meal_execution" DROP CONSTRAINT "meal_execution_chosen_option_fk";
ALTER TABLE "meal_execution" DROP CONSTRAINT "meal_execution_c4";
ALTER TABLE "meal_execution" DROP COLUMN "items";
ALTER TABLE "meal_execution" DROP COLUMN "chosen_option_definition_id";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261222020000_meal_execution_details';
COMMIT;
```

Every meal execution keeps its ID, status, option, description, comment, and revision.
