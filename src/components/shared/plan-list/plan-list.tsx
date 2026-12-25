"use client";

import { Button } from "@fradelli/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type RefObject, useId, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { PlanActivateDialog } from "@/components/shared/plan-activate-dialog/plan-activate-dialog";
import { PlanDomainSwitch } from "@/components/shared/plan-domain-switch/plan-domain-switch";
import { PlanCard } from "./components/plan-card/plan-card";
import { planListStyles } from "./plan-list.styles";
import type { PlanListItem, PlanListProps } from "./plan-list.types";
import { filterPlansByName } from "./plan-list.utils";

/**
 * The page of the plans of one kind: switch, search, "Novo plano", and one card per plan. Training
 * and nutrition show this same page; only the texts, the icon, and the actions behind it differ.
 */
export function PlanList({
  domain,
  title,
  listLabel,
  emptyTitle,
  emptyDescription,
  icon,
  plans,
  newPlanHref,
  nameMaxLength,
  rename,
  activate,
  activationNote,
  activationBlock,
}: PlanListProps) {
  const t = useTranslations("plans");
  const id = useId();
  const [query, setQuery] = useState("");
  const [activating, setActivating] = useState<PlanListItem | null>(null);
  const restoreFocus = useRef<HTMLButtonElement | null>(null);
  const visiblePlans = filterPlansByName(plans, query);
  const block = activating ? (activationBlock?.(activating) ?? null) : null;

  function startActivation(plan: PlanListItem, trigger: RefObject<HTMLButtonElement | null>) {
    restoreFocus.current = trigger.current;
    setActivating(plan);
  }

  return (
    <PageLayout aria-labelledby={`${id}-title`}>
      {/* The page opens on its content; the title names the page for assistive technology. */}
      <h1 id={`${id}-title`} className="sr-only">
        {title}
      </h1>
      <PlanDomainSwitch current={domain} />
      <div className={planListStyles.toolbar}>
        <InputGroup className={planListStyles.search}>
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
        {newPlanHref ? (
          <Button tone="general" asChild>
            <Link href={newPlanHref}>
              <Plus aria-hidden />
              {t("newPlan")}
            </Link>
          </Button>
        ) : (
          <>
            <Button tone="general" disabled aria-describedby={`${id}-new-unavailable`}>
              <Plus aria-hidden />
              {t("newPlan")}
            </Button>
            <span id={`${id}-new-unavailable`} className="sr-only">
              {t("newPlanUnavailable")}
            </span>
          </>
        )}
      </div>
      {plans.length === 0 ? (
        <PageState titleId={`${id}-empty`} title={emptyTitle} description={emptyDescription} />
      ) : visiblePlans.length === 0 ? (
        <p className={planListStyles.noResults} role="status">
          {t("noResults", { query: query.trim() })}
        </p>
      ) : (
        <ul className={planListStyles.plans} aria-label={listLabel}>
          {visiblePlans.map((plan) => (
            <li key={plan.planId}>
              <PlanCard
                plan={plan}
                icon={icon}
                nameMaxLength={nameMaxLength}
                rename={rename}
                onActivate={(trigger) => startActivation(plan, trigger)}
              />
            </li>
          ))}
        </ul>
      )}
      {activating && block ? (
        <ConfirmDialog
          title={block.title}
          description={block.description}
          cancelLabel={t("close")}
          restoreFocusRef={restoreFocus}
          onClose={() => setActivating(null)}
        />
      ) : activating ? (
        <PlanActivateDialog
          plan={activating}
          replacing={plans.find((plan) => plan.active) ?? null}
          note={activationNote}
          activate={() => activate(activating)}
          restoreFocusRef={restoreFocus}
          onClose={() => setActivating(null)}
        />
      ) : null}
    </PageLayout>
  );
}
