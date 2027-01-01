"use client";

import { Badge } from "@fradelli/ui/badge";
import { Card, CardDescription, CardTitle } from "@fradelli/ui/card";
import {
  CalendarDays,
  CircleCheck,
  Clock,
  Copy,
  Dumbbell,
  Flame,
  Layers,
  Salad,
  Trash2,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef } from "react";

import { EditableText } from "@/components/shared/editable-text/editable-text";
import { Marker } from "@/components/shared/marker/marker";
import { MetaList } from "@/components/shared/meta-list/meta-list";
import type { MenuItem } from "@/components/shared/menu-items/menu-items.types";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { SortableRow } from "@/components/shared/sortable-row/sortable-row";
import { itemCardStyles } from "./item-card.styles";
import type { ItemCardAction, ItemCardFacts, ItemCardProps } from "./item-card.types";

const markerIcons = { training: <Dumbbell />, nutrition: <Salad />, warmup: <Flame /> };

// The order of the menu; the destructive action comes last.
const menuActions: readonly ItemCardAction[] = ["activate", "duplicate", "delete"];
const actionIcons = {
  activate: <CircleCheck aria-hidden />,
  duplicate: <Copy aria-hidden />,
  delete: <Trash2 aria-hidden />,
};

// The order of the facts under the name.
const factIcons = {
  workouts: <Dumbbell aria-hidden />,
  exercises: <Layers aria-hidden />,
  dayTypes: <CalendarDays aria-hidden />,
  meals: <Utensils aria-hidden />,
  plannedMinutes: <Clock aria-hidden />,
} satisfies Record<keyof ItemCardFacts, ReactNode>;
const factKeys = Object.keys(factIcons) as (keyof ItemCardFacts)[];

/**
 * One program or workout of a list: the list item with its drag handle, marker, name with a
 * pencil, badge, facts, and "⋯" menu. It builds every part from data, so all the lists show the
 * same card; a part without data is left out. The whole card is the link that opens the item, and
 * with `order` it moves from any place but its pencil and menu.
 */
export function ItemCard({
  id,
  name,
  unnamed = "",
  href,
  onOpen,
  marker,
  badge,
  facts,
  locked = false,
  rename,
  order,
  actions,
}: ItemCardProps) {
  const t = useTranslations("itemCard");
  const menuRef = useRef<HTMLButtonElement>(null);
  const shownName = name || unnamed;
  const offered = menuActions
    .filter((action) => actions?.[action])
    .map((action): MenuItem => ({
      key: action,
      label: t(action),
      icon: actionIcons[action],
      destructive: action === "delete",
      onSelect: () => actions?.[action]?.(menuRef),
    }));

  function renderLink(text: string | null) {
    return (
      <Link
        href={href}
        onClick={onOpen}
        className={text ? itemCardStyles.link : `${itemCardStyles.link} ${itemCardStyles.muted}`}
      >
        {text || unnamed}
      </Link>
    );
  }

  function renderCard(handle: ReactNode, moves: readonly MenuItem[] = []) {
    const last = offered.findIndex((item) => item.destructive);
    const items = offered.toSpliced(last < 0 ? offered.length : last, 0, ...moves);
    return (
      <Card surface="solid" size="sm" className={itemCardStyles.root} data-item-card={id}>
        <div className={itemCardStyles.row}>
          {handle}
          <Marker tone={marker === "warmup" ? "neutral" : "accent"}>
            {typeof marker === "string" ? markerIcons[marker] : marker.letter}
          </Marker>
          <div className={itemCardStyles.content}>
            <CardTitle className={itemCardStyles.heading}>
              {rename ? (
                <EditableText
                  {...rename}
                  disabled={locked}
                  value={name || null}
                  editLabel={(text) => t("rename", { name: text || unnamed })}
                  placeholder={unnamed}
                >
                  {renderLink}
                </EditableText>
              ) : (
                renderLink(name)
              )}
              {badge ? (
                <span className={itemCardStyles.badge}>
                  <Badge variant="success">{badge}</Badge>
                </span>
              ) : null}
            </CardTitle>
            <CardDescription>
              <MetaList
                items={factKeys.flatMap((key) => {
                  const count = facts[key];
                  return count === undefined
                    ? []
                    : [
                        {
                          key,
                          icon: factIcons[key],
                          srLabel: key === "plannedMinutes" ? t("plannedDurationLabel") : undefined,
                          value: t(`facts.${key}`, { count }),
                        },
                      ];
                })}
              />
            </CardDescription>
          </div>
          {items.length ? (
            <MoreActionsMenu
              label={t("moreActions", { name: shownName })}
              triggerRef={menuRef}
              items={items}
              disabled={locked}
            />
          ) : null}
        </div>
      </Card>
    );
  }

  return order ? (
    <SortableRow id={id} index={order.index} name={shownName} disabled={locked || order.disabled}>
      {renderCard}
    </SortableRow>
  ) : (
    <li>{renderCard(null)}</li>
  );
}
