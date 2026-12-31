"use client";

import { Badge } from "@fradelli/ui/badge";
import { CircleCheck, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { LinkCard } from "@/components/shared/link-card/link-card";
import { Marker } from "@/components/shared/marker/marker";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import type { PlanCardProps } from "./plan-card.types";

/** One plan of a list: its name, active badge, and summary; the "⋯" menu holds its actions. */
export function PlanCard({
  initiallyEditing,
  plan,
  icon,
  nameMaxLength,
  rename,
  onActivate,
  onDelete,
}: PlanCardProps) {
  const t = useTranslations("plans");
  const menuRef = useRef<HTMLButtonElement>(null);
  const name = plan.name ?? t("unnamedPlan");

  return (
    <LinkCard
      href={plan.href}
      title={plan.name}
      editTitle={{
        initiallyEditing,
        onSave: (value) => rename(plan, value),
        label: t("nameLabel"),
        editLabel: (value) => t("renamePlan", { name: value ?? t("unnamedPlan") }),
        placeholder: t("unnamedPlan"),
        maxLength: nameMaxLength,
      }}
      titleExtras={plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
      marker={<Marker>{icon}</Marker>}
      description={plan.summary}
      menu={
        <MoreActionsMenu
          label={t("moreActions", { name })}
          triggerRef={menuRef}
          items={[
            ...(plan.active
              ? []
              : [
                  {
                    key: "activate",
                    label: t("makeActive"),
                    icon: <CircleCheck aria-hidden />,
                    onSelect: () => onActivate(menuRef),
                  },
                ]),
            {
              key: "delete",
              label: t("delete"),
              icon: <Trash2 aria-hidden />,
              destructive: true,
              onSelect: () => onDelete(menuRef),
            },
          ]}
        />
      }
    />
  );
}
