-- KZ-E06-T39: a mobility activity without a session of the plan is completed like a sport practice,
-- with a retrospective record and no invented times.
--
-- Only the untimed branch of the constraint changes, and it only accepts more: every stored row
-- stays valid. The rest is the definition of 20261004120000_allow_retrospective_external_activity.
-- See rollback.md before restoring the old constraint.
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
      (("type" IN ('sport_practice'::"training_activity_type", 'specific_training'::"training_activity_type")
          OR ("type" = 'mobility'::"training_activity_type" AND "session_definition_id" IS NULL))
        AND "role" = 'primary'::"training_activity_role"
        AND "started_at" IS NULL AND "completed_at" IS NULL
        AND "actual_start_minute" IS NULL AND "actual_end_minute" IS NULL)
    ))
    OR
    ("status" = 'skipped'::"training_activity_status")
  );
