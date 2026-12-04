import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@fradelli/ui/card";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { TrainingPlanListEmptyState } from "./components/training-plan-list-empty-state/training-plan-list-empty-state";
import { trainingPlanListStyles } from "./training-plan-list.styles";
import type { TrainingPlanListProps } from "./training-plan-list.types";

export function TrainingPlanList({ plans }: TrainingPlanListProps) {
  const t = useTranslations("plans");

  return (
    <section className={trainingPlanListStyles.root} aria-labelledby="training-plan-list-title">
      <h1 id="training-plan-list-title" className={trainingPlanListStyles.title}>
        {t("title")}
      </h1>
      {plans.length ? (
        <ul className={trainingPlanListStyles.plans} aria-label={t("listLabel")}>
          {plans.map((plan) => (
            <li key={plan.id}>
              <Card size="sm">
                <CardHeader>
                  <div className={trainingPlanListStyles.heading}>
                    <CardTitle asChild>
                      <h2>{plan.planId}</h2>
                    </CardTitle>
                    <Badge variant={plan.active ? "success" : "secondary"}>
                      {plan.active ? t("active") : t("available")}
                    </Badge>
                  </div>
                  <CardDescription className={trainingPlanListStyles.metadata}>
                    {t("version", { version: plan.version })} ·{" "}
                    {t("workoutCount", { count: plan.workoutCount })}
                  </CardDescription>
                  <CardAction>
                    <Button asChild variant="outline" size="sm">
                      <Link
                        href={`/plans/${encodeURIComponent(plan.id)}`}
                        aria-label={t("openPlan", { planId: plan.planId, version: plan.version })}
                      >
                        {t("open")}
                      </Link>
                    </Button>
                  </CardAction>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <TrainingPlanListEmptyState />
      )}
    </section>
  );
}
