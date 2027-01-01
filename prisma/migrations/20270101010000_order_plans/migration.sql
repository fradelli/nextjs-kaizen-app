-- The place a person gives to a program in its list. Empty means never ordered, so no row changes
-- and every list keeps the order it has today. Earlier builds ignore the column.
ALTER TABLE "training_plan" ADD COLUMN "position" INTEGER CHECK ("position" >= 0);
ALTER TABLE "nutrition_plan" ADD COLUMN "position" INTEGER CHECK ("position" >= 0);
