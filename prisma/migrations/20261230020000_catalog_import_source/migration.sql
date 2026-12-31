ALTER TABLE "import_batch" DROP CONSTRAINT "import_batch_c2";
ALTER TABLE "import_batch" ADD CONSTRAINT "import_batch_c2"
 CHECK ((source_kind IN ('exercise_library','execution_metadata','training_schedule',
 'training_plan','nutrition_plan','training_pointer','nutrition_pointer','exercise_catalog')) IS TRUE);
