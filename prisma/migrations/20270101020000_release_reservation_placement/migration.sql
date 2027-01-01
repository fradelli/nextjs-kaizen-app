-- The schedule no longer writes todo_placement_version. The column and the four history tables leave
-- in a later migration, so that the previous build keeps running on this one.
ALTER TABLE "todo_reservation" ALTER COLUMN "placement_version_id" DROP NOT NULL;
