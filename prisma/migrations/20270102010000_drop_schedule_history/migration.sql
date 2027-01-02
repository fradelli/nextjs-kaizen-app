-- The owner decided on 2027-01-01 not to keep the old history of the schedule (KZ-E12-T43).
-- This deletes the rows of the four tables. Back up the database and stop the app first. Every build
-- from before this migration reads the dropped column, so start only a build that includes it.
ALTER TABLE "todo_reservation" DROP COLUMN "placement_version_id";
DROP TABLE "todo_placement_version";
DROP TABLE "agenda_activity_revision";
DROP TABLE "todo_revision";
DROP TABLE "todo_reservation_revision";
