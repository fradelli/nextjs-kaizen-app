import { connection } from "next/server";

import { queryActiveTrainingPlan } from "@/features/training/data/training-queries";
import { ActiveTrainingPlan } from "@/features/training/ui/components/active-training-plan/active-training-plan";

export default async function TrainingPage() {
  // The active plan is workspace data: render per request so the build never reads the database.
  await connection();
  return <ActiveTrainingPlan plan={await queryActiveTrainingPlan()} />;
}
