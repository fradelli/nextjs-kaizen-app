"use client";

import { Button } from "@fradelli/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fradelli/ui/input-group";
import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type RefObject, useId, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { ItemCard } from "@/components/shared/item-card/item-card";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { PlanActivateDialog } from "@/components/shared/plan-activate-dialog/plan-activate-dialog";
import { PlanDeleteDialog } from "@/components/shared/plan-delete-dialog/plan-delete-dialog";
import { PlanDomainSwitch } from "@/components/shared/plan-domain-switch/plan-domain-switch";
import { SortableList } from "@/components/shared/sortable-list/sortable-list";
import { planListStyles } from "./plan-list.styles";
import type { PlanListItem, PlanListProps } from "./plan-list.types";
import { filterPlansByName, sortPlansByOrder } from "./plan-list.utils";

/**
 * The page of the plans of one kind: switch, search, "Novo programa", and one card per plan. Training
 * and nutrition show this same page; only the texts and the actions behind it differ. The person
 * orders the cards, and the one left at the top becomes the active plan, after a confirmation.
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
  reorder,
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
    /** The order that waits for the confirmation, when a drop at the top asked for it. */
    order?: readonly string[];
  }> | null>(null);
  const router = useRouter();
  const list = useRef<HTMLUListElement>(null);
  // The order the person made, shown until the saved one arrives.
  const [order, setOrder] = useState<readonly string[] | null>(null);
  const [saving, setSaving] = useState(0);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [knownPlans, setKnownPlans] = useState(plans);
  if (knownPlans !== plans) {
    setKnownPlans(plans);
    if (!saving && !dialog) setOrder(null);
  }
  const confirmed = useRef(false);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const shownPlans = sortPlansByOrder(plans, order);
  const visiblePlans = filterPlansByName(shownPlans, query);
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

  function move(from: number, to: number) {
    const moved = shownPlans.toSpliced(from, 1).toSpliced(to, 0, shownPlans[from]!);
    const next = moved.map((plan) => plan.planId);
    const top = moved[0]!;
    setOrderError(null);
    setOrder(next);
    // Without an active plan, only a drop at the top chooses one.
    if (!top.active && (to === 0 || plans.some((plan) => plan.active))) {
      const card = [
        ...(list.current?.querySelectorAll<HTMLElement>("[data-item-card]") ?? []),
      ].find((element) => element.dataset.itemCard === shownPlans[from]!.planId);
      restoreFocus.current = card?.querySelector("button") ?? null;
      confirmed.current = false;
      setDialog({ kind: "activate", plan: top, order: next });
      return;
    }
    void saveOrder(next);
  }

  async function saveOrder(next: readonly string[]) {
    setSaving((count) => count + 1);
    let failure: string | null;
    try {
      failure = await reorder(next, null);
    } catch {
      failure = t("actionFailed");
    }
    setSaving((count) => count - 1);
    if (failure) {
      setOrderError(failure);
      setOrder(null);
    }
    router.refresh();
  }

  async function confirmActivation(plan: PlanListItem) {
    const failure = await (dialog?.order ? reorder(dialog.order, plan) : activate(plan));
    confirmed.current = failure === null;
    return failure;
  }

  function closeActivation() {
    // Giving up puts the card back in its place.
    if (dialog?.order && !confirmed.current) setOrder(null);
    setDialog(null);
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
          <Button type="button" disabled={creating} onClick={create}>
            <Plus aria-hidden />
            {t("newPlan")}
          </Button>
        ) : newPlanHref ? (
          <Button asChild>
            <Link href={newPlanHref}>
              <Plus aria-hidden />
              {t("newPlan")}
            </Link>
          </Button>
        ) : (
          <>
            <Button disabled aria-describedby={`${id}-new-unavailable`}>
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
      {orderError ? <p role="alert">{orderError}</p> : null}
      {plans.length === 0 ? (
        <PageState titleId={`${id}-empty`} title={emptyTitle} description={emptyDescription} />
      ) : visiblePlans.length === 0 ? (
        <p className={planListStyles.noResults} role="status">
          {t("noResults", { query: query.trim() })}
        </p>
      ) : (
        <SortableList count={visiblePlans.length} onMove={move}>
          <ul ref={list} className={planListStyles.plans} aria-label={listLabel}>
            {visiblePlans.map((plan, index) => (
              <ItemCard
                // A plan just created mounts again, with its suggested name open to edit.
                key={created === plan.planId ? `${plan.planId}-new` : plan.planId}
                id={plan.planId}
                name={plan.name}
                unnamed={t("unnamedPlan")}
                href={plan.href}
                marker={domain}
                badge={plan.active ? t("active") : undefined}
                facts={plan.facts}
                // A search shows only part of the list, so it has no order to change.
                order={{ index, disabled: visiblePlans.length < plans.length }}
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
        </SortableList>
      )}
      {dialog && block ? (
        <ConfirmDialog
          title={block.title}
          description={block.description}
          cancelLabel={t("close")}
          restoreFocusRef={restoreFocus}
          onClose={closeActivation}
        />
      ) : activating ? (
        <PlanActivateDialog
          plan={activating}
          replacing={plans.find((plan) => plan.active) ?? null}
          note={activationNote}
          activate={() => confirmActivation(activating)}
          restoreFocusRef={restoreFocus}
          onClose={closeActivation}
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
