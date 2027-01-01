import type { ItemCardFacts } from "@/components/shared/item-card/item-card.types";
import type { PlanDomainSwitchProps } from "@/components/shared/plan-domain-switch/plan-domain-switch.types";

/** A plan as every plan list shows it, whatever the plan holds. */
export type PlanListItem = Readonly<{
  /** Stays the same when a new version of the plan is saved. */
  planId: string;
  planVersionId: string;
  /** `null` when the plan was never named. */
  name: string | null;
  active: boolean;
  href: string;
  /** What the plan holds; the card writes it. */
  facts: ItemCardFacts;
}>;

export type PlanListProps = Readonly<{
  domain: PlanDomainSwitchProps["current"];
  title: string;
  /** Names the list for assistive technology. */
  listLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  plans: readonly PlanListItem[];
  /** Where "Novo programa" goes; without it, creating is shown as unavailable. */
  newPlanHref?: string;
  createPlan?: () => Promise<string | null>;
  nameMaxLength: number;
  /** Returns the message of a failure, or `null` when the name was saved. */
  rename: (plan: PlanListItem, name: string) => Promise<string | null>;
  /** Returns the message of a failure, or `null` when the plan became active. */
  activate: (plan: PlanListItem) => Promise<string | null>;
  /**
   * Saves the order of every plan, from the top, and makes `main` the active one in the same save.
   * Returns the message of a failure, or `null` when it was saved.
   */
  reorder: (planIds: readonly string[], main: PlanListItem | null) => Promise<string | null>;
  /** Shown in the confirmation: what changing the active plan does not touch. */
  activationNote?: string;
  /** Returns the message of a failure, or `null` when the plan was deleted and the page refreshed. */
  remove: (plan: PlanListItem) => Promise<string | null>;
  /** Shown in the confirmation: what deleting keeps, such as the workouts already recorded. */
  deletionNote: string;
  /** Why the plan cannot be active yet, shown instead of the confirmation. */
  activationBlock?: (plan: PlanListItem) => Readonly<{ title: string; description: string }> | null;
}>;
