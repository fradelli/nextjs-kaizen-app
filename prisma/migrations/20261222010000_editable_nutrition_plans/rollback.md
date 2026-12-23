# Rollback

Deploy the previous build. It does not read `nutrition_plan_save_receipt`, and plans written in the app stay valid rows for it, so the table and the nullable `meal_rule` can stay.

To remove them after the previous build is back, and only when no day type has a null `meal_rule`:

```sql
DROP TABLE "nutrition_plan_save_receipt";
ALTER TABLE "nutrition_day_type_definition" ALTER COLUMN "meal_rule" SET NOT NULL;
```

Then mark the migration rolled back with `prisma migrate resolve --rolled-back 20261222010000_editable_nutrition_plans`. Plans written in the app keep their versions; deleting them is not part of the rollback.
