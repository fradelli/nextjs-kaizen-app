import { connection } from "next/server";

import { queryTrainingPlanList } from "@/features/training/data/training-queries";
import { TrainingPlanList } from "@/features/training/ui/components/training-plan-list/training-plan-list";
import {
  createTrainingPlanAction,
  activateTrainingPlanAction,
  deleteTrainingPlanAction,
  orderTrainingPlansAction,
  renameTrainingPlanAction,
} from "./training-plan-actions";

export default async function PlansPage() {
  // Plans are workspace data: render per request so the build never reads the database.
  await connection();
  const plans = await queryTrainingPlanList();

  return (
    <TrainingPlanList
      createPlan={createTrainingPlanAction}
      plans={plans}
      actions={{
        rename: renameTrainingPlanAction,
        activate: activateTrainingPlanAction,
        remove: deleteTrainingPlanAction,
        order: orderTrainingPlansAction,
      }}
    />
  );
}
