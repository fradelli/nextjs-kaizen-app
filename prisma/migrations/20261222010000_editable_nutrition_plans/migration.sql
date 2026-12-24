-- KZ-E07-T06: nutrition plans written and edited in the app.
--
-- Plan content stays immutable: every save writes a new version, so a recorded meal keeps the
-- content it was planned with. Nothing existing is changed or removed.

-- A day type written in the app may have no meal rule; the app calls it a note.
ALTER TABLE "nutrition_day_type_definition" ALTER COLUMN "meal_rule" DROP NOT NULL;

-- One row per save attempt: repeating a key returns the first result.
CREATE TABLE "nutrition_plan_save_receipt" (
    "workspace_id" UUID NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "signature" CHAR(64) NOT NULL,
    "plan_id" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "nutrition_plan_version_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nutrition_plan_save_receipt_pkey" PRIMARY KEY ("workspace_id", "idempotency_key")
);
CREATE INDEX "nutrition_plan_save_receipt_plan_idx" ON "nutrition_plan_save_receipt"("workspace_id", "plan_id");
CREATE INDEX "nutrition_plan_save_receipt_version_idx" ON "nutrition_plan_save_receipt"("workspace_id", "nutrition_plan_version_id");
ALTER TABLE "nutrition_plan_save_receipt" ADD CONSTRAINT "nutrition_plan_save_receipt_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_plan_save_receipt" ADD CONSTRAINT "nutrition_plan_save_receipt_plan_fk" FOREIGN KEY ("workspace_id", "plan_id") REFERENCES "nutrition_plan"("workspace_id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "nutrition_plan_save_receipt" ADD CONSTRAINT "nutrition_plan_save_receipt_version_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id") REFERENCES "nutrition_plan_version"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE TRIGGER "history_delete" BEFORE DELETE ON "nutrition_plan_save_receipt" FOR EACH ROW EXECUTE FUNCTION reject_history_delete();
