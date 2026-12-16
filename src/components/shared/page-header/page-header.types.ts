import type { ReactNode } from "react";

export type PageHeaderProps = Readonly<{
  /** The way back, usually a `BackButton`. */
  back?: ReactNode;
  /** The tile beside the title, usually a `Marker`. */
  marker?: ReactNode;
  /** The page title: a `PageTitle`, or an `EditableText` that renders one. */
  title: ReactNode;
  /** Shown after the title, such as a status badge. */
  titleExtras?: ReactNode;
  description?: ReactNode;
  /** Page actions on the right, such as a menu. */
  actions?: ReactNode;
}>;

export type PageTitleProps = Readonly<{ id: string; children: ReactNode }>;
