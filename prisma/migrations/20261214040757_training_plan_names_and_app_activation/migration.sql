-- The active training plan is chosen in the app, so its activation has no imported pointer.
-- Nutrition activations still need the pointer of their own domain.
ALTER TABLE "plan_activation" ALTER COLUMN "pointer_import_batch_id" DROP NOT NULL;

CREATE OR REPLACE FUNCTION protect_activation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected_kind text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(NEW) - 'superseded_at') IS DISTINCT FROM (to_jsonb(OLD) - 'superseded_at')
       OR OLD.superseded_at IS NOT NULL OR NEW.superseded_at IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'ACTIVATION_IMMUTABLE';
    END IF;
  END IF;
  IF NEW.pointer_import_batch_id IS NULL AND NEW.domain = 'training' THEN
    RETURN NEW;
  END IF;
  expected_kind := NEW.domain::text || '_pointer';
  IF NOT EXISTS (SELECT 1 FROM import_batch WHERE id = NEW.pointer_import_batch_id AND source_kind = expected_kind) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'ACTIVATION_POINTER_KIND_INVALID';
  END IF;
  RETURN NEW;
END;
$$;

-- Name a person gives to a training plan; every version of the plan shares it.
CREATE TABLE "training_plan_name" (
    "workspace_id" UUID NOT NULL,
    "plan_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_plan_name_pkey" PRIMARY KEY ("workspace_id","plan_id"),
    CONSTRAINT "training_plan_name_name_check" CHECK (char_length(btrim("name")) BETWEEN 1 AND 80 AND "name" = btrim("name"))
);

ALTER TABLE "training_plan_name" ADD CONSTRAINT "training_plan_name_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
