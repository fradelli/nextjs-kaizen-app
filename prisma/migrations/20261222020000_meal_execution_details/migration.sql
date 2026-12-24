-- KZ-E07-T03: record a meal with what was eaten.
--
-- Additive only: existing meal executions keep every value, and the new columns stay empty for
-- them. The status rules of meal_execution_c2 are unchanged.

-- The option that was on screen when the meal was concluded, for any status; option_definition_id
-- stays the option of a `followed_plan` meal, as before.
ALTER TABLE "meal_execution" ADD COLUMN "chosen_option_definition_id" UUID;
-- The foods as recorded: food, quantity and unit as text, eaten, and extra (added that day only).
ALTER TABLE "meal_execution" ADD COLUMN "items" JSONB;
ALTER TABLE "meal_execution" ADD CONSTRAINT "meal_execution_c4" CHECK ((items IS NULL OR jsonb_typeof(items) = 'array') IS TRUE);
ALTER TABLE "meal_execution" ADD CONSTRAINT "meal_execution_chosen_option_fk" FOREIGN KEY ("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "chosen_option_definition_id") REFERENCES "meal_option_definition"("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "meal_execution_i4" ON "meal_execution"("workspace_id", "nutrition_plan_version_id", "meal_definition_id", "chosen_option_definition_id");

-- One row per recording attempt: repeating an operation returns the first result.
CREATE TABLE "meal_execution_receipt" (
    "workspace_id" UUID NOT NULL,
    "operation_id" UUID NOT NULL,
    "signature" CHAR(64) NOT NULL,
    "meal_execution_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meal_execution_receipt_pkey" PRIMARY KEY ("workspace_id", "operation_id")
);
CREATE INDEX "meal_execution_receipt_execution_idx" ON "meal_execution_receipt"("workspace_id", "meal_execution_id");
ALTER TABLE "meal_execution_receipt" ADD CONSTRAINT "meal_execution_receipt_workspace_fk" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "meal_execution_receipt" ADD CONSTRAINT "meal_execution_receipt_execution_fk" FOREIGN KEY ("workspace_id", "meal_execution_id") REFERENCES "meal_execution"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE TRIGGER "history_delete" BEFORE DELETE ON "meal_execution_receipt" FOR EACH ROW EXECUTE FUNCTION reject_history_delete();
