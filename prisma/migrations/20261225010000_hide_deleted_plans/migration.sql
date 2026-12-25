-- KZ-E06-T32: delete a plan by hiding it.
--
-- Additive only: every plan keeps its rows, versions, and activations, and the new column stays
-- empty for them. Workouts, meals, notes, and schedule entries keep referring to the versions of a
-- deleted plan, so history stays readable.

-- When the person deleted the plan; a deleted plan leaves the lists, its address, and activation.
ALTER TABLE "training_plan" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);
ALTER TABLE "nutrition_plan" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);
