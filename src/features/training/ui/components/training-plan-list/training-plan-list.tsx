"use client";

import { Button } from "@fradelli/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { TrainingPlanCard } from "./components/training-plan-card/training-plan-card";
import { TrainingPlanListEmptyState } from "./components/training-plan-list-empty-state/training-plan-list-empty-state";
import { trainingPlanListStyles } from "./training-plan-list.styles";
import type { TrainingPlanListProps } from "./training-plan-list.types";
import { filterTrainingPlansByName } from "./training-plan-list.utils";

export function TrainingPlanList({ plans, actions }: TrainingPlanListProps) {
  const t = useTranslations("plans");
  const [query, setQuery] = useState("");
  const visiblePlans = filterTrainingPlansByName(plans, query);
  const activePlan = plans.find((plan) => plan.active) ?? null;

  return (
    <section className={trainingPlanListStyles.root} aria-labelledby="training-plan-list-title">
      <h1 id="training-plan-list-title" className={trainingPlanListStyles.title}>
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
        <TrainingPlanListEmptyState />
      ) : visiblePlans.length === 0 ? (
        <p className={trainingPlanListStyles.noResults} role="status">
          {t("noResults", { query: query.trim() })}
        </p>
      ) : (
        <ul className={trainingPlanListStyles.plans} aria-label={t("listLabel")}>
          {visiblePlans.map((plan) => (
            <li key={plan.planId}>
              <TrainingPlanCard plan={plan} activePlan={activePlan} actions={actions} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
