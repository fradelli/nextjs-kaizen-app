# Rollback of 20261224010000_allow_untimed_mobility_completion

Deploy the previous build and keep the new constraint. It only accepts more rows than the old one,
so everything the previous build writes is still valid. That build shows a recorded mobility as
completed and still corrects its comment; it only stops offering the record for new ones.

Restore the old constraint only when no mobility was recorded without times. Check first:

```sql
SELECT count(*) FROM "training_day_activity"
WHERE "type" = 'mobility' AND "status" = 'completed' AND "started_at" IS NULL;
```

Count deleted activities too: the constraint also covers them. If the result is not zero, the old
constraint refuses those rows. Keep the new constraint. Do not delete the rows, return them to
`scheduled`, or invent times for them.

If the result is zero, run in one transaction, with the app stopped:

```sql
BEGIN;
ALTER TABLE "training_day_activity"
  DROP CONSTRAINT "training_day_activity_timestamps_ck",
  ADD CONSTRAINT "training_day_activity_timestamps_ck" CHECK (
    ("status" = 'scheduled'::"training_activity_status"
      AND "started_at" IS NULL AND "completed_at" IS NULL)
    OR
    ("status" IN ('in_progress'::"training_activity_status", 'paused'::"training_activity_status")
      AND "started_at" IS NOT NULL AND "completed_at" IS NULL)
    OR
    ("status" = 'completed'::"training_activity_status" AND (
      ("started_at" IS NOT NULL AND "completed_at" IS NOT NULL
        AND "completed_at" >= "started_at")
      OR
      ("type" IN ('sport_practice'::"training_activity_type", 'specific_training'::"training_activity_type")
        AND "role" = 'primary'::"training_activity_role"
        AND "started_at" IS NULL AND "completed_at" IS NULL
        AND "actual_start_minute" IS NULL AND "actual_end_minute" IS NULL)
    ))
    OR
    ("status" = 'skipped'::"training_activity_status")
  );
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261224010000_allow_untimed_mobility_completion';
COMMIT;
```

If a row appeared after the check, the statement fails and the transaction changes nothing.
