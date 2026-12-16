"use client";

import { Button } from "@fradelli/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { TrainingPlanCard } from "./components/training-plan-card/training-plan-card";
import { trainingPlanListStyles } from "./training-plan-list.styles";
import type { TrainingPlanListProps } from "./training-plan-list.types";
import { filterTrainingPlansByName } from "./training-plan-list.utils";

export function TrainingPlanList({ plans, rename }: TrainingPlanListProps) {
  const t = useTranslations("plans");
  const [query, setQuery] = useState("");
  const visiblePlans = filterTrainingPlansByName(plans, query);

  return (
    <PageLayout aria-labelledby="training-plan-list-title">
      {/* The page opens on its content; the title names the page for assistive technology. */}
      <h1 id="training-plan-list-title" className="sr-only">
        {t("title")}
      </h1>
      <div className={trainingPlanListStyles.toolbar}>
        <InputGroup className={trainingPlanListStyles.search}>
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
          />
        </InputGroup>
        {/* Creating plans arrives with KZ-E06-T29. */}
        <Button tone="general" disabled aria-describedby="training-plan-new-unavailable">
          <Plus aria-hidden />
          {t("newPlan")}
        </Button>
        <span id="training-plan-new-unavailable" className="sr-only">
          {t("newPlanUnavailable")}
        </span>
      </div>
      {plans.length === 0 ? (
        <PageState
          titleId="training-plan-list-empty"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
        />
      ) : visiblePlans.length === 0 ? (
        <p className={trainingPlanListStyles.noResults} role="status">
          {t("noResults", { query: query.trim() })}
        </p>
      ) : (
        <ul className={trainingPlanListStyles.plans} aria-label={t("listLabel")}>
          {visiblePlans.map((plan) => (
            <li key={plan.planId}>
              <TrainingPlanCard plan={plan} rename={rename} />
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
}
