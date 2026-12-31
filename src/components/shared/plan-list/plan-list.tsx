"use client";

import { Button } from "@fradelli/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type RefObject, useId, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { ItemCard } from "@/components/shared/item-card/item-card";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { PlanActivateDialog } from "@/components/shared/plan-activate-dialog/plan-activate-dialog";
import { PlanDeleteDialog } from "@/components/shared/plan-delete-dialog/plan-delete-dialog";
import { PlanDomainSwitch } from "@/components/shared/plan-domain-switch/plan-domain-switch";
import { planListStyles } from "./plan-list.styles";
import type { PlanListItem, PlanListProps } from "./plan-list.types";
import { filterPlansByName } from "./plan-list.utils";

/**
 * The page of the plans of one kind: switch, search, "Novo programa", and one card per plan. Training
 * and nutrition show this same page; only the texts and the actions behind it differ.
 */
export function PlanList({
  domain,
  title,
  listLabel,
  emptyTitle,
  emptyDescription,
  plans,
  newPlanHref,
  createPlan,
  nameMaxLength,
  rename,
  activate,
  activationNote,
  activationBlock,
  remove,
  deletionNote,
}: PlanListProps) {
  const t = useTranslations("plans");
  const tDeletion = useTranslations("planDeletion");
  const id = useId();
  const [created, setCreated] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  async function create() {
    if (!createPlan || creating) return;
    setCreating(true);
    setFailed(false);
    try {
      const planId = await createPlan();
      if (!planId) {
        setFailed(true);
        return;
      }
      setQuery("");
      setCreated(planId);
    } catch {
      setFailed(true);
    } finally {
      setCreating(false);
    }
  }
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Readonly<{
    kind: "activate" | "delete";
    plan: PlanListItem;
  }> | null>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const visiblePlans = filterPlansByName(plans, query);
  const activating = dialog?.kind === "activate" ? dialog.plan : null;
  const deleting = dialog?.kind === "delete" ? dialog.plan : null;
  const block = activating
    ? (activationBlock?.(activating) ?? null)
    : // The active plan stays: the person makes another plan active first.
      deleting?.active
      ? { title: tDeletion("activeTitle"), description: tDeletion("activeDescription") }
      : null;

  function open(
    kind: "activate" | "delete",
    plan: PlanListItem,
    trigger: RefObject<HTMLButtonElement | null>,
  ) {
    restoreFocus.current = trigger.current;
    setDialog({ kind, plan });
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
            ref={search}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
          />
        </InputGroup>
        {createPlan ? (
          <Button type="button" tone="general" disabled={creating} onClick={create}>
            <Plus aria-hidden />
            {t("newPlan")}
          </Button>
        ) : newPlanHref ? (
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
      {failed ? <p role="alert">{t("createFailed")}</p> : null}
      {plans.length === 0 ? (
        <PageState titleId={`${id}-empty`} title={emptyTitle} description={emptyDescription} />
      ) : visiblePlans.length === 0 ? (
        <p className={planListStyles.noResults} role="status">
          {t("noResults", { query: query.trim() })}
        </p>
      ) : (
        <ul className={planListStyles.plans} aria-label={listLabel}>
          {visiblePlans.map((plan) => (
            <ItemCard
              // A plan just created mounts again, with its suggested name open to edit.
              key={created === plan.planId ? `${plan.planId}-new` : plan.planId}
              id={plan.planId}
              name={plan.name}
              unnamed={t("unnamedPlan")}
              href={plan.href}
              marker={domain}
              badge={plan.active ? t("active") : undefined}
              summary={[{ key: "summary", value: plan.summary }]}
              rename={{
                initiallyEditing: created === plan.planId,
                label: t("nameLabel"),
                maxLength: nameMaxLength,
                onSave: (name) => rename(plan, name),
              }}
              actions={{
                activate: plan.active ? undefined : (trigger) => open("activate", plan, trigger),
                delete: (trigger) => open("delete", plan, trigger),
              }}
            />
          ))}
        </ul>
      )}
      {dialog && block ? (
        <ConfirmDialog
          title={block.title}
          description={block.description}
          cancelLabel={t("close")}
          restoreFocusRef={restoreFocus}
          onClose={() => setDialog(null)}
        />
      ) : activating ? (
        <PlanActivateDialog
          plan={activating}
          replacing={plans.find((plan) => plan.active) ?? null}
          note={activationNote}
          activate={() => activate(activating)}
          restoreFocusRef={restoreFocus}
          onClose={() => setDialog(null)}
        />
      ) : deleting ? (
        <PlanDeleteDialog
          name={deleting.name}
          note={deletionNote}
          remove={() => remove(deleting)}
          restoreFocusRef={restoreFocus}
          onDeleted={() => {
            // The card is gone: the focus goes to the search, at the top of the list.
            restoreFocus.current = search.current;
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </PageLayout>
  );
}
