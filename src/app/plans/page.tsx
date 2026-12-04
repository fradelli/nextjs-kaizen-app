import { connection } from "next/server";

import { queryPublicTrainingPlan } from "@/features/training/data/training-queries";
import { TrainingPlanView } from "@/features/training/ui/components/training-plan-view/training-plan-view";

export default async function PlansPage() {
  // The active plan is workspace data: render per request so the build never reads the database.
  await connection();
  const plan = await queryPublicTrainingPlan();

  return <TrainingPlanView plan={plan} />;
}
