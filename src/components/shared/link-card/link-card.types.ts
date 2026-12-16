import type { ReactNode } from "react";

import type { EditableTextProps } from "@/components/shared/editable-text/editable-text.types";

export type LinkCardProps = Readonly<{
  href: string;
  /** The title as it shows; `null` shows the placeholder of `editTitle`, quieter. */
  title: string | null;
  /** Makes the title editable in place with a pencil beside it. */
  editTitle?: Omit<EditableTextProps, "value" | "children" | "textClassName">;
  /** Shown after the title, such as the active badge. */
  titleExtras?: ReactNode;
  /** The tile on the left, usually a `Marker`. */
  marker: ReactNode;
  /** Short facts under the title, usually a `MetaList`. */
  description: ReactNode;
  /** The card actions on the right, usually a `MoreActionsMenu`. */
  menu?: ReactNode;
}>;
