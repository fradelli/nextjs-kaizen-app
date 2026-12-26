import { NutritionPlanEditor } from "@/features/nutrition/ui/components/nutrition-plan-editor/nutrition-plan-editor";
import { saveNutritionPlanAction } from "../nutrition-plan-actions";

export default function NewNutritionPlanPage() {
  return <NutritionPlanEditor plan={null} save={saveNutritionPlanAction} />;
}
