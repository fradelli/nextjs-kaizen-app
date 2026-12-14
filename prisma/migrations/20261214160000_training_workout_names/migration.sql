-- Name a person gives to a workout of a training plan; every version of the plan shares it.
-- The imported name stays in the workout definition, so dropping this table brings it back.
CREATE TABLE "training_session_name" (
    "workspace_id" UUID NOT NULL,
    "plan_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_session_name_pkey" PRIMARY KEY ("workspace_id","plan_id","session_id"),
    CONSTRAINT "training_session_name_name_check" CHECK (char_length(btrim("name")) BETWEEN 1 AND 80 AND "name" = btrim("name"))
);

ALTER TABLE "training_session_name" ADD CONSTRAINT "training_session_name_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
