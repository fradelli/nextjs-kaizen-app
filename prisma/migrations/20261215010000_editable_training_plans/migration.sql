-- KZ-E06-T29: training plans are created and edited in the app.
--
-- A plan keeps one identity per workspace in training_plan, which points at its current
-- composition (a training_plan_version row) and counts saved revisions. A composition the app
-- writes has no import batch. Imported compositions stay immutable and are never deleted.
-- A composition the app wrote may lose its workouts and exercises only while no recorded or
-- scheduled workout references them: the existing RESTRICT foreign keys keep those.

ALTER TABLE "training_plan_version" ALTER COLUMN "import_batch_id" DROP NOT NULL;
ALTER TABLE "training_plan_version" ADD CONSTRAINT "training_plan_version_u3" UNIQUE ("id", "plan_id");

-- Plan order of the workouts. Imported workouts have none and keep their session ID order.
ALTER TABLE "training_session_definition" ADD COLUMN "ordinal" INTEGER;
ALTER TABLE "training_session_definition"
  ADD CONSTRAINT "training_session_definition_c2" CHECK ("ordinal" IS NULL OR "ordinal" > 0);

-- Stable identity of an exercise item across saves. Imported items use their row ID.
ALTER TABLE "training_exercise_definition" ADD COLUMN "logical_id" TEXT;
ALTER TABLE "training_exercise_definition" DISABLE TRIGGER "definition_immutable";
UPDATE "training_exercise_definition" SET "logical_id" = "id"::text;
ALTER TABLE "training_exercise_definition" ENABLE TRIGGER "definition_immutable";
ALTER TABLE "training_exercise_definition" ALTER COLUMN "logical_id" SET NOT NULL;
ALTER TABLE "training_exercise_definition" ALTER COLUMN "logical_id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "training_exercise_definition"
  ADD CONSTRAINT "training_exercise_definition_c3" CHECK (char_length("logical_id") BETWEEN 1 AND 80);
ALTER TABLE "training_exercise_definition"
  ADD CONSTRAINT "training_exercise_definition_u3" UNIQUE ("session_definition_id", "logical_id");

-- Identity, current composition, and revision of a plan in a workspace.
CREATE TABLE "training_plan" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "plan_id" TEXT NOT NULL,
    "current_version_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_plan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "training_plan_revision_check" CHECK ("revision" > 0)
);

CREATE UNIQUE INDEX "training_plan_workspace_id_plan_id_key" ON "training_plan"("workspace_id", "plan_id");
CREATE INDEX "training_plan_current_version_id_plan_id_idx" ON "training_plan"("current_version_id", "plan_id");

ALTER TABLE "training_plan" ADD CONSTRAINT "training_plan_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "training_plan" ADD CONSTRAINT "training_plan_current_version_id_plan_id_fkey" FOREIGN KEY ("current_version_id", "plan_id") REFERENCES "training_plan_version"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Prescription of each set of an exercise item the app wrote. Imported items keep the
-- per-exercise prescription and have no rows here.
CREATE TABLE "training_set_prescription" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "training_plan_version_id" UUID NOT NULL,
    "session_definition_id" UUID NOT NULL,
    "exercise_prescription_id" UUID NOT NULL,
    "logical_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "target_minimum" INTEGER NOT NULL,
    "target_maximum" INTEGER NOT NULL,
    "load_kg" DECIMAL(10,3),
    "rest_seconds" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_set_prescription_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "training_set_prescription_check" CHECK (
      "position" > 0
      AND "kind" IN ('warmup', 'work')
      AND char_length("logical_id") BETWEEN 1 AND 80
      AND "target_minimum" > 0
      AND "target_maximum" >= "target_minimum"
      AND ("load_kg" IS NULL OR "load_kg" >= 0)
      AND ("rest_seconds" IS NULL OR "rest_seconds" >= 0)
    )
);

CREATE UNIQUE INDEX "training_set_prescription_exercise_prescription_id_position_key" ON "training_set_prescription"("exercise_prescription_id", "position");
CREATE UNIQUE INDEX "training_set_prescription_exercise_prescription_id_logical__key" ON "training_set_prescription"("exercise_prescription_id", "logical_id");
CREATE INDEX "training_set_prescription_training_plan_version_id_idx" ON "training_set_prescription"("training_plan_version_id");

ALTER TABLE "training_set_prescription" ADD CONSTRAINT "training_set_prescription_exercise_fkey" FOREIGN KEY ("training_plan_version_id", "session_definition_id", "exercise_prescription_id") REFERENCES "training_exercise_definition"("training_plan_version_id", "session_definition_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- One receipt per save command, so that repeating a lost save returns its first result.
CREATE TABLE "training_plan_save_receipt" (
    "workspace_id" UUID NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "signature" CHAR(64) NOT NULL,
    "plan_id" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "training_plan_version_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_plan_save_receipt_pkey" PRIMARY KEY ("workspace_id", "idempotency_key")
);

CREATE INDEX "training_plan_save_receipt_workspace_id_plan_id_idx" ON "training_plan_save_receipt"("workspace_id", "plan_id");
CREATE INDEX "training_plan_save_receipt_training_plan_version_id_idx" ON "training_plan_save_receipt"("training_plan_version_id");

ALTER TABLE "training_plan_save_receipt" ADD CONSTRAINT "training_plan_save_receipt_workspace_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "training_plan_save_receipt" ADD CONSTRAINT "training_plan_save_receipt_plan_fkey" FOREIGN KEY ("workspace_id", "plan_id") REFERENCES "training_plan"("workspace_id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_plan_save_receipt" ADD CONSTRAINT "training_plan_save_receipt_version_fkey" FOREIGN KEY ("training_plan_version_id") REFERENCES "training_plan_version"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Imported definitions stay undeletable. Definitions the app wrote can be replaced; the RESTRICT
-- foreign keys of assignments, activities, and executions still keep the ones a workout uses.
CREATE FUNCTION reject_imported_definition_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM training_plan_version
    WHERE id = OLD.training_plan_version_id AND import_batch_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'HISTORY_DELETE_FORBIDDEN';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER "history_delete" ON "training_session_definition";
CREATE TRIGGER "history_delete" BEFORE DELETE ON "training_session_definition" FOR EACH ROW EXECUTE FUNCTION reject_imported_definition_delete();
DROP TRIGGER "history_delete" ON "training_exercise_definition";
CREATE TRIGGER "history_delete" BEFORE DELETE ON "training_exercise_definition" FOR EACH ROW EXECUTE FUNCTION reject_imported_definition_delete();
CREATE TRIGGER "history_delete" BEFORE DELETE ON "training_set_prescription" FOR EACH ROW EXECUTE FUNCTION reject_imported_definition_delete();
CREATE TRIGGER "definition_immutable" BEFORE UPDATE ON "training_set_prescription" FOR EACH ROW EXECUTE FUNCTION reject_definition_change();

-- Only imported prescriptions must match a reviewed dose; the app writes its own per set.
CREATE OR REPLACE FUNCTION validate_prescription() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE rule jsonb;
BEGIN
  IF EXISTS (
    SELECT 1 FROM training_plan_version
    WHERE id = NEW.training_plan_version_id AND import_batch_id IS NULL
  ) THEN
    RETURN NEW;
  END IF;
  SELECT normalization_rule INTO rule FROM exercise_definition WHERE id = NEW.exercise_definition_id;
  IF rule IS NULL OR jsonb_typeof(rule->'prescriptions') IS DISTINCT FROM 'array'
     OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(rule->'prescriptions') dose
       WHERE dose->>'source_text' = NEW.prescribed_text AND dose = NEW.normalized_dose
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'PRESCRIPTION_NOT_REVIEWED';
  END IF;
  RETURN NEW;
END;
$$;

-- The 2026-11-17 prescription tables were never read or written: plans are edited in the
-- tables above instead (owner decision of 2026-12-15). Stop if any of them holds data.
-- Rollback: run the CREATE statements of 20261117010000_workout_plan_prescriptions again.
DO $$
DECLARE
  table_name text;
  has_rows boolean;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['workout_plan', 'equipment_group'] LOOP
    IF to_regclass(table_name) IS NOT NULL THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I)', table_name) INTO has_rows;
      IF has_rows THEN
        RAISE EXCEPTION '% holds data; migrate it before dropping', table_name;
      END IF;
    END IF;
  END LOOP;
END;
$$;

DROP TABLE IF EXISTS "equipment_group_item";
DROP TABLE IF EXISTS "equipment_group";
DROP TABLE IF EXISTS "workout_prescription_stage";
DROP TABLE IF EXISTS "workout_prescription_set";
DROP TABLE IF EXISTS "workout_prescription_exercise";
DROP TABLE IF EXISTS "workout_prescription_block";
DROP TABLE IF EXISTS "workout_prescription_version";
DROP TABLE IF EXISTS "planned_workout";
DROP TABLE IF EXISTS "workout_plan";
