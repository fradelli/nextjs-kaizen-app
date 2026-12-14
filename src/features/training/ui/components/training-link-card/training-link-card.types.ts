import type { ReactNode } from "react";

import type { EditableTextProps } from "@/components/shared/editable-text/editable-text.types";

export type TrainingLinkCardProps = Readonly<{
  href: string;
  /** The title as it shows; `null` shows the placeholder of `editTitle`, quieter. */
  title: string | null;
  /** Makes the title editable in place with a pencil beside it. */
  editTitle?: Omit<EditableTextProps, "value" | "children" | "textClassName">;
  /** Shown after the title, such as the active badge; stays clickable. */
  titleExtras?: ReactNode;
  /** The tile on the left: a letter or an icon. */
  marker: ReactNode;
  markerTone?: "accent" | "neutral";
  description: ReactNode;
}>;
