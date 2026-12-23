-- KZ-E17-T09: nutrition plans, their content, and the active nutrition plan belong to a workspace.
--
-- No ID or link changes. The migration runs in one transaction and stops, without changing
-- anything, when it cannot decide who owns the plans or which plan is active.
-- plan_activation and import_batch are not changed, so the previous build can still read them
-- (see rollback.md).

DO $$
DECLARE
  workspace_count integer;
  active_count integer;
BEGIN
  -- A new database is migrated before its workspace exists and has no plan to assign.
  IF EXISTS (SELECT 1 FROM nutrition_plan_version) THEN
    SELECT count(*) INTO workspace_count FROM workspace;
    IF workspace_count <> 1 THEN
      RAISE EXCEPTION 'NUTRITION_PLAN_OWNER_AMBIGUOUS: there are nutrition plans and % workspaces; exactly one is needed to own them', workspace_count;
    END IF;
  END IF;

  SELECT count(DISTINCT nutrition_plan_version_id) INTO active_count
  FROM plan_activation WHERE domain = 'nutrition' AND superseded_at IS NULL;
  IF active_count > 1 THEN
    RAISE EXCEPTION 'ACTIVE_NUTRITION_PLAN_AMBIGUOUS: the environments have % different active nutrition plans; keep one', active_count;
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
  SELECT id INTO owner FROM workspace WHERE EXISTS (SELECT 1 FROM nutrition_plan_version);
  FOREACH content_table IN ARRAY ARRAY[
    'nutrition_plan_version', 'nutrition_day_type_definition', 'meal_definition',
    'nutrition_day_type_meal', 'meal_option_definition'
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
ALTER TABLE "nutrition_day_type_definition" DROP CONSTRAINT "nutrition_day_type_definition_plan_fk";
ALTER TABLE "meal_definition" DROP CONSTRAINT "meal_definition_plan_fk";
ALTER TABLE "nutrition_day_type_meal" DROP CONSTRAINT "nutrition_day_type_meal_day_type_fk";
ALTER TABLE "nutrition_day_type_meal" DROP CONSTRAINT "nutrition_day_type_meal_meal_fk";
ALTER TABLE "meal_option_definition" DROP CONSTRAINT "meal_option_definition_meal_fk";
ALTER TABLE "meal_option_definition" DROP CONSTRAINT "meal_option_definition_reference_fk";
ALTER TABLE "daily_nutrition_assignment" DROP CONSTRAINT "daily_nutrition_assignment_day_type_fk";
ALTER TABLE "meal_execution" DROP CONSTRAINT "meal_execution_meal_fk";
ALTER TABLE "meal_execution" DROP CONSTRAINT "meal_execution_option_fk";

-- Keys. Two workspaces may hold the same plan ID and version.
DROP INDEX "nutrition_plan_version_u1";
CREATE UNIQUE INDEX "nutrition_plan_version_u1" ON "nutrition_plan_version"("workspace_id", "plan_id", "version");
CREATE UNIQUE INDEX "nutrition_plan_version_u3" ON "nutrition_plan_version"("workspace_id", "id");
CREATE UNIQUE INDEX "nutrition_plan_version_u4" ON "nutrition_plan_version"("workspace_id", "id", "plan_id");
DROP INDEX "nutrition_day_type_definition_u3";
CREATE UNIQUE INDEX "nutrition_day_type_definition_u3" ON "nutrition_day_type_definition"("workspace_id", "nutrition_plan_version_id", "id");
DROP INDEX "meal_definition_u3";
CREATE UNIQUE INDEX "meal_definition_u3" ON "meal_definition"("workspace_id", "nutrition_plan_version_id", "id");
DROP INDEX "meal_option_definition_u3";
CREATE UNIQUE INDEX "meal_option_definition_u3" ON "meal_option_definition"("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "id");
DROP INDEX "meal_option_definition_u4";
CREATE UNIQUE INDEX "meal_option_definition_u4" ON "meal_option_definition"("workspace_id", "nutrition_plan_version_id", "id");

ALTER TABLE "nutrition_plan_version" ADD CONSTRAINT "nutrition_plan_version_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_day_type_definition" ADD CONSTRAINT "nutrition_day_type_definition_plan_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id") REFERENCES "nutrition_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "meal_definition" ADD CONSTRAINT "meal_definition_plan_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id") REFERENCES "nutrition_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_day_type_meal" ADD CONSTRAINT "nutrition_day_type_meal_day_type_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "day_type_id") REFERENCES "nutrition_day_type_definition"("workspace_id", "nutrition_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_day_type_meal" ADD CONSTRAINT "nutrition_day_type_meal_meal_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "meal_id") REFERENCES "meal_definition"("workspace_id", "nutrition_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "meal_option_definition" ADD CONSTRAINT "meal_option_definition_meal_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "meal_definition_id") REFERENCES "meal_definition"("workspace_id", "nutrition_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "meal_option_definition" ADD CONSTRAINT "meal_option_definition_reference_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "reference_option_id") REFERENCES "meal_option_definition"("workspace_id", "nutrition_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
-- Records use their own workspace_id, so they cannot point to a plan of another workspace.
ALTER TABLE "daily_nutrition_assignment" ADD CONSTRAINT "daily_nutrition_assignment_day_type_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "day_type_id") REFERENCES "nutrition_day_type_definition"("workspace_id", "nutrition_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "meal_execution" ADD CONSTRAINT "meal_execution_meal_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "meal_definition_id") REFERENCES "meal_definition"("workspace_id", "nutrition_plan_version_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "meal_execution" ADD CONSTRAINT "meal_execution_option_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "option_definition_id") REFERENCES "meal_option_definition"("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Indexes led by the workspace, for the keys above.
DROP INDEX "nutrition_day_type_meal_i2";
CREATE INDEX "nutrition_day_type_meal_i2" ON "nutrition_day_type_meal"("workspace_id", "nutrition_plan_version_id", "day_type_id");
DROP INDEX "nutrition_day_type_meal_i3";
CREATE INDEX "nutrition_day_type_meal_i3" ON "nutrition_day_type_meal"("workspace_id", "nutrition_plan_version_id", "meal_id");
DROP INDEX "meal_option_definition_i1";
CREATE INDEX "meal_option_definition_i1" ON "meal_option_definition"("workspace_id", "nutrition_plan_version_id", "reference_option_id");
DROP INDEX "daily_nutrition_assignment_i1";
CREATE INDEX "daily_nutrition_assignment_i1" ON "daily_nutrition_assignment"("workspace_id", "nutrition_plan_version_id", "day_type_id");
DROP INDEX "meal_execution_i2";
CREATE INDEX "meal_execution_i2" ON "meal_execution"("workspace_id", "nutrition_plan_version_id", "meal_definition_id");
DROP INDEX "meal_execution_i3";
CREATE INDEX "meal_execution_i3" ON "meal_execution"("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "option_definition_id");

-- A plan written by a person has no import, energy range, modules, or professional status.
ALTER TABLE "nutrition_plan_version" ALTER COLUMN "import_batch_id" DROP NOT NULL;
ALTER TABLE "nutrition_plan_version" ALTER COLUMN "professional_status" DROP NOT NULL;
ALTER TABLE "nutrition_day_type_definition"
  ALTER COLUMN "energy_band_id" DROP NOT NULL,
  ALTER COLUMN "minimum_kcal" DROP NOT NULL,
  ALTER COLUMN "maximum_kcal" DROP NOT NULL,
  ALTER COLUMN "energy_band_status" DROP NOT NULL,
  ALTER COLUMN "minimum_modules" DROP NOT NULL,
  ALTER COLUMN "maximum_modules" DROP NOT NULL;
ALTER TABLE "nutrition_day_type_definition" DROP CONSTRAINT "nutrition_day_type_definition_c1";
ALTER TABLE "nutrition_day_type_definition" ADD CONSTRAINT "nutrition_day_type_definition_c1" CHECK ((
  ordinal > 0
  AND ((energy_band_id IS NULL AND minimum_kcal IS NULL AND maximum_kcal IS NULL AND energy_band_status IS NULL)
    OR (energy_band_id IS NOT NULL AND minimum_kcal >= 0 AND maximum_kcal >= minimum_kcal AND energy_band_status IS NOT NULL))
  AND ((minimum_modules IS NULL AND maximum_modules IS NULL)
    OR (minimum_modules >= 0 AND maximum_modules >= minimum_modules))
) IS TRUE);

-- Content that existed only in the source document of the import. An absent key stays NULL.
ALTER TABLE "nutrition_plan_version"
  ADD COLUMN "approval" JSONB,
  ADD COLUMN "use_policy" JSONB,
  ADD COLUMN "carbohydrate_modules" JSONB,
  ADD COLUMN "food_preferences" JSONB,
  ADD COLUMN "unknowns" JSONB;
ALTER TABLE "nutrition_plan_version" DISABLE TRIGGER "definition_immutable";
UPDATE "nutrition_plan_version" version SET
  "approval" = batch.source_document -> 'approval',
  "use_policy" = batch.source_document -> 'use_policy',
  "carbohydrate_modules" = batch.source_document -> 'carbohydrate_modules',
  "food_preferences" = batch.source_document -> 'food_preferences',
  "unknowns" = batch.source_document -> 'unknowns'
FROM import_batch batch
WHERE batch.id = version.import_batch_id;
ALTER TABLE "nutrition_plan_version" ENABLE TRIGGER "definition_immutable";

-- Identity, name, and revision of a nutrition plan in a workspace.
CREATE TABLE "nutrition_plan" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "plan_id" TEXT NOT NULL,
    "name" TEXT,
    "current_version_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nutrition_plan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "nutrition_plan_name_check" CHECK ("name" IS NULL OR ("name" = btrim("name") AND char_length("name") BETWEEN 1 AND 80)),
    CONSTRAINT "nutrition_plan_revision_check" CHECK ("revision" >= 0)
);
CREATE UNIQUE INDEX "nutrition_plan_workspace_id_plan_id_key" ON "nutrition_plan"("workspace_id", "plan_id");
CREATE INDEX "nutrition_plan_current_version_idx" ON "nutrition_plan"("workspace_id", "current_version_id", "plan_id");
ALTER TABLE "nutrition_plan" ADD CONSTRAINT "nutrition_plan_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_plan" ADD CONSTRAINT "nutrition_plan_current_version_fk" FOREIGN KEY ("workspace_id", "current_version_id", "plan_id") REFERENCES "nutrition_plan_version"("workspace_id", "id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- One plan row for each imported plan: its active version, otherwise its newest one.
INSERT INTO "nutrition_plan" ("id", "workspace_id", "plan_id", "current_version_id", "revision")
SELECT DISTINCT ON (version.workspace_id, version.plan_id)
  gen_random_uuid(), version.workspace_id, version.plan_id, version.id, 0
FROM nutrition_plan_version version
ORDER BY version.workspace_id, version.plan_id,
  EXISTS (
    SELECT 1 FROM plan_activation activation
    WHERE activation.nutrition_plan_version_id = version.id
      AND activation.domain = 'nutrition' AND activation.superseded_at IS NULL
  ) DESC,
  CASE WHEN version.version ~ '^\d{1,9}(\.\d{1,9})*$' THEN string_to_array(version.version, '.')::integer[] END DESC NULLS LAST,
  version.version DESC;

-- The active nutrition plan of each workspace, and the ones that were active before.
CREATE TABLE "nutrition_plan_activation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "nutrition_plan_version_id" UUID NOT NULL,
    "activated_at" TIMESTAMPTZ(6) NOT NULL,
    "superseded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nutrition_plan_activation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "nutrition_plan_activation_check" CHECK ("superseded_at" IS NULL OR "superseded_at" >= "activated_at")
);
CREATE UNIQUE INDEX "nutrition_plan_activation_current_unique" ON "nutrition_plan_activation"("workspace_id") WHERE "superseded_at" IS NULL;
CREATE INDEX "nutrition_plan_activation_version_idx" ON "nutrition_plan_activation"("workspace_id", "nutrition_plan_version_id");
ALTER TABLE "nutrition_plan_activation" ADD CONSTRAINT "nutrition_plan_activation_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_plan_activation" ADD CONSTRAINT "nutrition_plan_activation_version_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id") REFERENCES "nutrition_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Environments that agree on the active plan become one current row: the latest activation. The
-- others stay only in plan_activation.
INSERT INTO "nutrition_plan_activation" ("id", "workspace_id", "nutrition_plan_version_id", "activated_at", "superseded_at", "created_at")
SELECT activation.id, version.workspace_id, version.id, activation.activated_at, activation.superseded_at, activation.created_at
FROM plan_activation activation
JOIN nutrition_plan_version version ON version.id = activation.nutrition_plan_version_id
WHERE activation.domain = 'nutrition'
  AND (activation.superseded_at IS NOT NULL OR activation.id = (
    SELECT id FROM plan_activation
    WHERE domain = 'nutrition' AND superseded_at IS NULL
    ORDER BY activated_at DESC, id LIMIT 1
  ));

-- Rows are only closed, never changed or deleted; the function is shared with training.
CREATE TRIGGER "protect_activation" BEFORE UPDATE ON "nutrition_plan_activation" FOR EACH ROW EXECUTE FUNCTION protect_training_plan_activation();
CREATE TRIGGER "history_delete" BEFORE DELETE ON "nutrition_plan_activation" FOR EACH ROW EXECUTE FUNCTION reject_history_delete();
