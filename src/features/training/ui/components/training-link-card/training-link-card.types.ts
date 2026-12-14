import type { ReactNode } from "react";

export type TrainingLinkCardProps = Readonly<{
  href: string;
  title: string;
  /** A placeholder title, such as an unnamed plan, reads quieter. */
  titleMuted?: boolean;
  /** Shown after the title, such as the active badge or the rename button; stays clickable. */
  titleExtras?: ReactNode;
  /** The tile on the left: a letter or an icon. */
  marker: ReactNode;
  markerTone?: "accent" | "neutral";
  description: ReactNode;
}>;
