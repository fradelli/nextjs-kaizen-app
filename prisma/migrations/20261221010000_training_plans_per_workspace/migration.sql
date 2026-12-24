-- KZ-E17-T08: training plans, their content, and the active plan belong to a workspace.
--
-- No row is rewritten: every ID and link stays as it was. The migration runs in one transaction
-- and stops, without changing anything, when it cannot decide who owns the plans, which plan is
-- active, or which plan a saved name belongs to.
-- plan_activation is not changed, so the previous build can still read it (see rollback.md).

DO $$
DECLARE
  workspace_count integer;
  active_count integer;
  orphan_count integer;
BEGIN
  -- A new database is migrated before its workspace exists and has no plan to assign.
  IF EXISTS (SELECT 1 FROM training_plan_version) THEN
    SELECT count(*) INTO workspace_count FROM workspace;
    IF workspace_count <> 1 THEN
      RAISE EXCEPTION 'TRAINING_PLAN_OWNER_AMBIGUOUS: there are training plans and % workspaces; exactly one is needed to own them', workspace_count;
    END IF;
  END IF;

  SELECT count(DISTINCT training_plan_version_id) INTO active_count
  FROM plan_activation WHERE domain = 'training' AND superseded_at IS NULL;
  IF active_count > 1 THEN
    RAISE EXCEPTION 'ACTIVE_TRAINING_PLAN_AMBIGUOUS: the environments have % different active training plans; keep one', active_count;
  END IF;

  SELECT count(*) INTO orphan_count
  FROM (SELECT plan_id FROM training_plan_name UNION SELECT plan_id FROM training_session_name) named
  WHERE NOT EXISTS (SELECT 1 FROM training_plan_version version WHERE version.plan_id = named.plan_id);
  IF orphan_count > 0 THEN
    RAISE EXCEPTION 'TRAINING_PLAN_NAME_WITHOUT_PLAN: % named training plans do not exist', orphan_count;
  END IF;
END;
$$;

-- Owner of the plan content. The value comes from a column default, removed right after, because
-- an UPDATE would have to switch off the triggers that keep definitions immutable.
DO $$
DECLARE
  owner uuid;
  content_table text;
BEGIN
  SELECT id INTO owner FROM workspace WHERE EXISTS (SELECT 1 FROM training_plan_version);
  FOREACH content_table IN ARRAY ARRAY[
    'training_plan_version', 'training_session_definition',
    'training_exercise_definition', 'training_set_prescription'
  ] LOOP
    IF owner IS NULL THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN "workspace_id" UUID NOT NULL', content_table);
    ELSE
      EXECUTE format('ALTER TABLE %I ADD COLUMN "workspace_id" UUID NOT NULL DEFAULT %L', content_table, owner);
      EXECUTE format('ALTER TABLE %I ALTER COLUMN "workspace_id" DROP DEFAULT', content_table);
    END IF;
  END LOOP;
END;
$$;

-- Foreign keys that did not include the workspace.
ALTER TABLE "training_session_definition" DROP CONSTRAINT "training_session_definition_plan_fk";
ALTER TABLE "training_exercise_definition" DROP CONSTRAINT "training_exercise_definition_session_fk";
ALTER TABLE "training_set_prescription" DROP CONSTRAINT "training_set_prescription_exercise_fkey";
ALTER TABLE "daily_training_assignment" DROP CONSTRAINT "daily_training_assignment_plan_fk";
ALTER TABLE "daily_training_assignment" DROP CONSTRAINT "daily_training_assignment_main_session_fk";
ALTER TABLE "daily_training_assignment" DROP CONSTRAINT "daily_training_assignment_preparation_session_fk";
ALTER TABLE "training_day_activity" DROP CONSTRAINT "training_day_activity_plan_fk";
ALTER TABLE "training_day_activity" DROP CONSTRAINT "training_day_activity_main_session_fk";
ALTER TABLE "training_day_activity" DROP CONSTRAINT "training_day_activity_preparation_session_fk";
ALTER TABLE "training_exercise_execution" DROP CONSTRAINT "training_exercise_execution_prescription_fk";
ALTER TABLE "training_activity_exercise_execution" DROP CONSTRAINT "training_activity_exercise_execution_prescription_fk";
ALTER TABLE "training_plan" DROP CONSTRAINT "training_plan_current_version_id_plan_id_fkey";
ALTER TABLE "training_plan_save_receipt" DROP CONSTRAINT "training_plan_save_receipt_version_fkey";

-- Keys. Two workspaces may hold the same plan ID and version.
DROP INDEX "training_plan_version_u1";
ALTER TABLE "training_plan_version" DROP CONSTRAINT "training_plan_version_u3";
CREATE UNIQUE INDEX "training_plan_version_u1" ON "training_plan_version"("workspace_id", "plan_id", "version");
CREATE UNIQUE INDEX "training_plan_version_u3" ON "training_plan_version"("workspace_id", "id", "plan_id");
CREATE UNIQUE INDEX "training_plan_version_u4" ON "training_plan_version"("workspace_id", "id");
DROP INDEX "training_session_definition_u2";
CREATE UNIQUE INDEX "training_session_definition_u2" ON "training_session_definition"("workspace_id", "training_plan_version_id", "id");
DROP INDEX "training_exercise_definition_u2";
CREATE UNIQUE INDEX "training_exercise_definition_u2" ON "training_exercise_definition"("workspace_id", "training_plan_version_id", "session_definition_id", "id");

-- Indexes of the referencing side, now led by the workspace.
DROP INDEX "training_set_prescription_training_plan_version_id_idx";
CREATE INDEX "training_set_prescription_exercise_idx" ON "training_set_prescription"("workspace_id", "training_plan_version_id", "session_definition_id", "exercise_prescription_id");
DROP INDEX "daily_training_assignment_i1";
CREATE INDEX "daily_training_assignment_i1" ON "daily_training_assignment"("workspace_id", "training_plan_version_id", "main_session_id");
DROP INDEX "daily_training_assignment_i2";
CREATE INDEX "daily_training_assignment_i2" ON "daily_training_assignment"("workspace_id", "training_plan_version_id", "preparation_session_id");
DROP INDEX "training_day_activity_i3";
CREATE INDEX "training_day_activity_i3" ON "training_day_activity"("workspace_id", "training_plan_version_id", "session_definition_id");
DROP INDEX "training_day_activity_i4";
CREATE INDEX "training_day_activity_i4" ON "training_day_activity"("workspace_id", "training_plan_version_id", "preparation_session_definition_id");
DROP INDEX "training_exercise_execution_i2";
CREATE INDEX "training_exercise_execution_i2" ON "training_exercise_execution"("workspace_id", "training_plan_version_id", "session_definition_id", "exercise_definition_id");
DROP INDEX "training_activity_exercise_execution_i1";
CREATE INDEX "training_activity_exercise_execution_i1" ON "training_activity_exercise_execution"("workspace_id", "training_plan_version_id", "session_definition_id", "exercise_definition_id");
DROP INDEX "training_plan_current_version_id_plan_id_idx";
CREATE INDEX "training_plan_workspace_id_current_version_id_plan_id_idx" ON "training_plan"("workspace_id", "current_version_id", "plan_id");
DROP INDEX "training_plan_save_receipt_training_plan_version_id_idx";
CREATE INDEX "training_plan_save_receipt_version_idx" ON "training_plan_save_receipt"("workspace_id", "training_plan_version_id");

-- The same foreign keys, now refusing a plan, workout, or exercise of another workspace.
ALTER TABLE "training_plan_version" ADD CONSTRAINT "training_plan_version_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_session_definition" ADD CONSTRAINT "training_session_definition_plan_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id") REFERENCES "training_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_exercise_definition" ADD CONSTRAINT "training_exercise_definition_session_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "session_definition_id") REFERENCES "training_session_definition"("workspace_id", "training_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_set_prescription" ADD CONSTRAINT "training_set_prescription_exercise_fkey" FOREIGN KEY ("workspace_id", "training_plan_version_id", "session_definition_id", "exercise_prescription_id") REFERENCES "training_exercise_definition"("workspace_id", "training_plan_version_id", "session_definition_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "daily_training_assignment" ADD CONSTRAINT "daily_training_assignment_plan_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id") REFERENCES "training_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "daily_training_assignment" ADD CONSTRAINT "daily_training_assignment_main_session_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "main_session_id") REFERENCES "training_session_definition"("workspace_id", "training_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "daily_training_assignment" ADD CONSTRAINT "daily_training_assignment_preparation_session_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "preparation_session_id") REFERENCES "training_session_definition"("workspace_id", "training_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_day_activity" ADD CONSTRAINT "training_day_activity_plan_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id") REFERENCES "training_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_day_activity" ADD CONSTRAINT "training_day_activity_main_session_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "session_definition_id") REFERENCES "training_session_definition"("workspace_id", "training_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_day_activity" ADD CONSTRAINT "training_day_activity_preparation_session_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "preparation_session_definition_id") REFERENCES "training_session_definition"("workspace_id", "training_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_exercise_execution" ADD CONSTRAINT "training_exercise_execution_prescription_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "session_definition_id", "exercise_definition_id") REFERENCES "training_exercise_definition"("workspace_id", "training_plan_version_id", "session_definition_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_activity_exercise_execution" ADD CONSTRAINT "training_activity_exercise_execution_prescription_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id", "session_definition_id", "exercise_definition_id") REFERENCES "training_exercise_definition"("workspace_id", "training_plan_version_id", "session_definition_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_plan" ADD CONSTRAINT "training_plan_current_version_fk" FOREIGN KEY ("workspace_id", "current_version_id", "plan_id") REFERENCES "training_plan_version"("workspace_id", "id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_plan_save_receipt" ADD CONSTRAINT "training_plan_save_receipt_version_fkey" FOREIGN KEY ("workspace_id", "training_plan_version_id") REFERENCES "training_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Imported plans get the row that plans created in the app already have. Revision 0 means the
-- plan was never saved in the app. Its current composition is the one shown until now: the active
-- version, or the newest one.
ALTER TABLE "training_plan" DROP CONSTRAINT "training_plan_revision_check";
ALTER TABLE "training_plan" ADD CONSTRAINT "training_plan_revision_check" CHECK ("revision" >= 0);
INSERT INTO "training_plan" ("id", "workspace_id", "plan_id", "current_version_id", "revision")
SELECT DISTINCT ON (version.workspace_id, version.plan_id)
  gen_random_uuid(), version.workspace_id, version.plan_id, version.id, 0
FROM training_plan_version version
WHERE NOT EXISTS (
  SELECT 1 FROM training_plan plan
  WHERE plan.workspace_id = version.workspace_id AND plan.plan_id = version.plan_id
)
ORDER BY version.workspace_id, version.plan_id,
  EXISTS (
    SELECT 1 FROM plan_activation activation
    WHERE activation.training_plan_version_id = version.id
      AND activation.domain = 'training' AND activation.superseded_at IS NULL
  ) DESC,
  CASE WHEN version.version ~ '^\d{1,9}(\.\d{1,9})*$' THEN string_to_array(version.version, '.')::integer[] END DESC NULLS LAST,
  version.version DESC;

-- Names belong to a plan of the workspace.
ALTER TABLE "training_plan_name" ADD CONSTRAINT "training_plan_name_plan_fk" FOREIGN KEY ("workspace_id", "plan_id") REFERENCES "training_plan"("workspace_id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_session_name" ADD CONSTRAINT "training_session_name_plan_fk" FOREIGN KEY ("workspace_id", "plan_id") REFERENCES "training_plan"("workspace_id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- The active training plan of each workspace, and the ones that were active before.
CREATE TABLE "training_plan_activation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "training_plan_version_id" UUID NOT NULL,
    "activated_at" TIMESTAMPTZ(6) NOT NULL,
    "superseded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_plan_activation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "training_plan_activation_check" CHECK ("superseded_at" IS NULL OR "superseded_at" >= "activated_at")
);
CREATE UNIQUE INDEX "training_plan_activation_current_unique" ON "training_plan_activation"("workspace_id") WHERE "superseded_at" IS NULL;
CREATE INDEX "training_plan_activation_version_idx" ON "training_plan_activation"("workspace_id", "training_plan_version_id");
ALTER TABLE "training_plan_activation" ADD CONSTRAINT "training_plan_activation_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "training_plan_activation" ADD CONSTRAINT "training_plan_activation_version_fk" FOREIGN KEY ("workspace_id", "training_plan_version_id") REFERENCES "training_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Environments that agree on the active plan become one current row: the latest activation, which
-- is the one the app reads. The others stay only in plan_activation.
INSERT INTO "training_plan_activation" ("id", "workspace_id", "training_plan_version_id", "activated_at", "superseded_at", "created_at")
SELECT activation.id, version.workspace_id, version.id, activation.activated_at, activation.superseded_at, activation.created_at
FROM plan_activation activation
JOIN training_plan_version version ON version.id = activation.training_plan_version_id
WHERE activation.domain = 'training'
  AND (activation.superseded_at IS NOT NULL OR activation.id = (
    SELECT id FROM plan_activation
    WHERE domain = 'training' AND superseded_at IS NULL
    ORDER BY activated_at DESC, id LIMIT 1
  ));

CREATE FUNCTION protect_training_plan_activation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(NEW) - 'superseded_at') IS DISTINCT FROM (to_jsonb(OLD) - 'superseded_at')
     OR OLD.superseded_at IS NOT NULL OR NEW.superseded_at IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'ACTIVATION_IMMUTABLE';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "protect_activation" BEFORE UPDATE ON "training_plan_activation" FOR EACH ROW EXECUTE FUNCTION protect_training_plan_activation();
CREATE TRIGGER "history_delete" BEFORE DELETE ON "training_plan_activation" FOR EACH ROW EXECUTE FUNCTION reject_history_delete();

-- A composition that a scheduled or recorded workout uses keeps all its content, whether it was
-- imported or written in the app. Imported ones stay undeletable while the import exists.
CREATE OR REPLACE FUNCTION reject_imported_definition_delete() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  owner uuid := OLD.workspace_id;
  version_id uuid := OLD.training_plan_version_id;
BEGIN
  IF EXISTS (SELECT 1 FROM daily_training_assignment WHERE workspace_id = owner AND training_plan_version_id = version_id)
    OR EXISTS (SELECT 1 FROM training_day_activity WHERE workspace_id = owner AND training_plan_version_id = version_id)
    OR EXISTS (SELECT 1 FROM training_exercise_execution WHERE workspace_id = owner AND training_plan_version_id = version_id)
    OR EXISTS (SELECT 1 FROM training_activity_exercise_execution WHERE workspace_id = owner AND training_plan_version_id = version_id)
    OR EXISTS (SELECT 1 FROM training_plan_version WHERE id = version_id AND import_batch_id IS NOT NULL)
  THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'HISTORY_DELETE_FORBIDDEN';
  END IF;
  RETURN OLD;
END;
$$;
ALTER FUNCTION reject_imported_definition_delete() RENAME TO reject_used_definition_delete;
