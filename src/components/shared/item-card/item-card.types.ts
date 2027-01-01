import type { MouseEventHandler, RefObject } from "react";

import type { EditableTextProps } from "@/components/shared/editable-text/editable-text.types";

/** What the tile on the left shows: the kind of program, a warm-up, or the letter of a workout. */
export type ItemCardMarker = "training" | "nutrition" | "warmup" | Readonly<{ letter: string }>;

/** The actions a card can offer. The card decides their order, text, and icon. */
export type ItemCardAction = "activate" | "duplicate" | "delete";

/**
 * What the item holds, as numbers. The card decides the icon, the text, and the order of each fact,
 * so no list can write its own sentence.
 */
export type ItemCardFacts = Readonly<{
  workouts?: number;
  exercises?: number;
  dayTypes?: number;
  meals?: number;
  plannedMinutes?: number;
}>;

export type ItemCardProps = Readonly<{
  /** Identifies the card in its list; the card is found by it, such as to return the focus. */
  id: string;
  /** `null` or empty shows `unnamed`, quieter. */
  name: string | null;
  /** Shown, and used to name the controls of the card, while there is no name. */
  unnamed?: string;
  href: string;
  /** Runs on the title link, such as to open a view inside the current page. */
  onOpen?: MouseEventHandler<HTMLAnchorElement>;
  marker: ItemCardMarker;
  /** The state after the name, such as "Principal". */
  badge?: string;
  facts: ItemCardFacts;
  /** Keeps every control in its place, but unavailable, such as while a workout runs. */
  locked?: boolean;
  /** Makes the name editable in place, with a pencil beside it. */
  rename?: Pick<EditableTextProps, "initiallyEditing" | "label" | "maxLength" | "onSave">;
  /** Lets the person move the card in its `SortableList`. */
  order?: Readonly<{ index: number; disabled?: boolean }>;
  /** Each action receives the "⋯" button, so the focus can return to it after a dialog. */
  actions?: Readonly<
    Partial<Record<ItemCardAction, (trigger: RefObject<HTMLButtonElement | null>) => void>>
  >;
}>;
