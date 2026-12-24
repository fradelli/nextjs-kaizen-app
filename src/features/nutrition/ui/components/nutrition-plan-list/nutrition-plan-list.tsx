"use client";

import { Button } from "@fradelli/ui/button";
import { Plus, Salad } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { PlanActivateDialog } from "@/components/shared/plan-activate-dialog/plan-activate-dialog";
import { PlanDomainSwitch } from "@/components/shared/plan-domain-switch/plan-domain-switch";
import type { NutritionPlanListItem } from "@/features/nutrition/application/nutrition-plan.types";
import { NutritionPlanCard } from "./components/nutrition-plan-card/nutrition-plan-card";
import type { NutritionPlanListProps } from "./nutrition-plan-list.types";

/** The nutrition plans of the workspace, the active one first, with activation and editing. */
export function NutritionPlanList({ plans, activate }: NutritionPlanListProps) {
  const t = useTranslations("nutritionPlans");
  const [activating, setActivating] = useState<NutritionPlanListItem | null>(null);
  const [incomplete, setIncomplete] = useState(false);
  const restoreFocus = useRef<HTMLButtonElement | null>(null);
  const current = plans.find((plan) => plan.active) ?? null;

  return (
    <PageLayout aria-labelledby="nutrition-plan-list-title">
      <h1 id="nutrition-plan-list-title" className="sr-only">
        {t("title")}
      </h1>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PlanDomainSwitch current="nutrition" />
        {plans.length > 0 ? (
          <Button tone="general" asChild>
            <Link href="/plans/nutrition/new">
              <Plus aria-hidden />
              {t("newPlan")}
            </Link>
          </Button>
        ) : null}
      </div>
      {plans.length === 0 ? (
        <PageState
          titleId="nutrition-plan-list-empty"
          layout="inline"
          icon={<Salad />}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          actions={
            <Button tone="general" asChild>
              <Link href="/plans/nutrition/new">
                <Plus aria-hidden />
                {t("newPlan")}
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t("listLabel")}>
          {plans.map((plan) => (
            <li key={plan.planId}>
              <NutritionPlanCard
                plan={plan}
                onActivate={(button) => {
                  restoreFocus.current = button;
                  if (plan.activatable) setActivating(plan);
                  else setIncomplete(true);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {activating ? (
        <PlanActivateDialog
          plan={activating}
          replacing={current}
          note={t(current ? "activateHistory" : "activateFirst")}
          activate={async () => {
            const result = await activate({ planVersionId: activating.planVersionId });
            if (result.status === "saved" || result.status === "unchanged") return null;
            if (result.status === "incomplete") return t("incompleteDescription");
            return t(result.status === "not_found" ? "notFound" : "actionFailed");
          }}
          restoreFocusRef={restoreFocus}
          onClose={() => setActivating(null)}
        />
      ) : null}
      {incomplete ? (
        <ConfirmDialog
          title={t("incompleteTitle")}
          description={t("incompleteDescription")}
          cancelLabel={t("close")}
          onClose={() => setIncomplete(false)}
        />
      ) : null}
    </PageLayout>
  );
}
