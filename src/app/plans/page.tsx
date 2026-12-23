import { connection } from "next/server";

import { PlanDomainSwitch } from "@/components/shared/plan-domain-switch/plan-domain-switch";
import { queryTrainingPlanList } from "@/features/training/data/training-queries";
import { TrainingPlanList } from "@/features/training/ui/components/training-plan-list/training-plan-list";
import { renameTrainingPlanAction } from "./training-plan-actions";

export default async function PlansPage() {
  // Plans are workspace data: render per request so the build never reads the database.
  await connection();
  const plans = await queryTrainingPlanList();

  return (
    <>
      <div className="mx-auto w-full max-w-3xl px-4 pt-4">
        <PlanDomainSwitch current="training" />
      </div>
      <TrainingPlanList plans={plans} rename={renameTrainingPlanAction} />
    </>
  );
}
