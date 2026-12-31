ALTER TYPE "measurement_type" ADD VALUE 'distance';
ALTER TYPE "measurement_type" ADD VALUE 'distance_time';

ALTER TABLE "training_set_prescription" ADD COLUMN "duration_seconds" INTEGER CHECK ("duration_seconds" > 0);
ALTER TABLE "training_set_execution" ADD COLUMN "duration_seconds" INTEGER CHECK ("duration_seconds" > 0);
ALTER TABLE "training_activity_set_execution" ADD COLUMN "duration_seconds" INTEGER CHECK ("duration_seconds" > 0);
ALTER TABLE "training_day_activity" ADD COLUMN "original_version_id" UUID;

CREATE TABLE "training_picker_preferences" (
  "workspace_id" UUID PRIMARY KEY REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  "value" JSONB NOT NULL
);
CREATE TABLE "workout_run" (
  "workspace_id" UUID PRIMARY KEY REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  "activity_id" TEXT NOT NULL,
  "civil_date" TEXT NOT NULL,
  "started_at" TIMESTAMPTZ(6) NOT NULL,
  "paused" BOOLEAN NOT NULL DEFAULT FALSE,
  composition JSONB,
  revision INTEGER NOT NULL DEFAULT 0,
  "intervals" JSONB NOT NULL
);
