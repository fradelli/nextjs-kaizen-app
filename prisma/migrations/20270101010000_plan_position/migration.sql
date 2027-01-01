-- The order a person gives to the programs of a workspace. A program without a row keeps the order
-- it has today, so the migration changes no existing row and no list. Earlier builds ignore the table.
CREATE TABLE "plan_position" (
  "workspace_id" UUID NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  "domain" "plan_domain" NOT NULL,
  "plan_id" TEXT NOT NULL,
  "position" INTEGER NOT NULL CHECK ("position" >= 0),
  PRIMARY KEY ("workspace_id", "domain", "plan_id")
);
