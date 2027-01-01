"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { PlanList } from "@/components/shared/plan-list/plan-list";
import type { PlanListItem } from "@/components/shared/plan-list/plan-list.types";
import type {
  ActivateNutritionPlanResult,
  RenameNutritionPlanResult,
} from "@/features/nutrition/application/nutrition-plan.types";
import { nutritionPlanLimits } from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import type { NutritionPlanListProps } from "./nutrition-plan-list.types";

/** The nutrition plans of the workspace, the active one first. */
export function NutritionPlanList({ plans, actions }: NutritionPlanListProps) {
  const t = useTranslations("nutritionPlans");
  const tPlans = useTranslations("plans");
  const tDeletion = useTranslations("planDeletion");
  const router = useRouter();
  const incomplete = new Set(
    plans.filter((plan) => !plan.activatable).map((plan) => plan.planVersionId),
  );

  async function rename(plan: PlanListItem, name: string): Promise<string | null> {
    let status: RenameNutritionPlanResult["status"];
    try {
      ({ status } = await actions.rename({ planVersionId: plan.planVersionId, name }));
    } catch {
      status = "failed";
    }
    if (status === "invalid") return tPlans("nameInvalid", { max: nutritionPlanLimits.name });
    if (status === "not_found") return tPlans("planNotFound");
    if (status !== "saved") return tPlans("actionFailed");
    router.refresh();
    return null;
  }

  async function remove(plan: PlanListItem): Promise<string | null> {
    const { status } = await actions.remove({ planVersionId: plan.planVersionId });
    if (status === "active_plan") return tDeletion("activeDescription");
    if (status === "not_found") return tPlans("planNotFound");
    if (status !== "saved") return tPlans("actionFailed");
    router.refresh();
    return null;
  }

  async function activate(plan: PlanListItem): Promise<string | null> {
    return activationFailure(await actions.activate({ planVersionId: plan.planVersionId }));
  }

  function activationFailure({ status }: ActivateNutritionPlanResult): string | null {
    if (status === "saved" || status === "unchanged") return null;
    if (status === "incomplete") return t("incompleteDescription");
    return tPlans(status === "not_found" ? "planNotFound" : "actionFailed");
  }

  return (
    <PlanList
      domain="nutrition"
      title={t("title")}
      listLabel={t("listLabel")}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      plans={plans.map((plan) => ({
        planId: plan.planId,
        planVersionId: plan.planVersionId,
        name: plan.name || null,
        active: plan.active,
        href: `/programs/nutrition/${encodeURIComponent(plan.planVersionId)}`,
        facts: { dayTypes: plan.dayTypeCount, meals: plan.mealCount },
      }))}
      newPlanHref="/programs/nutrition/new"
      nameMaxLength={nutritionPlanLimits.name}
      rename={rename}
      activate={activate}
      activationNote={t(plans.some((plan) => plan.active) ? "activateHistory" : "activateFirst")}
      remove={remove}
      reorder={async (planIds, main) =>
        activationFailure(await actions.order({ planIds, activate: main?.planVersionId ?? null }))
      }
      deletionNote={t("deleteHistory")}
      activationBlock={(plan) =>
        incomplete.has(plan.planVersionId)
          ? { title: t("incompleteTitle"), description: t("incompleteDescription") }
          : null
      }
    />
  );
}
