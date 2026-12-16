import type { ReactNode } from "react";

export type PageStateProps = Readonly<{
  /** Names the state region through `aria-labelledby`. */
  titleId: string;
  title: ReactNode;
  /** `1` when the state is the whole page, such as "page not found"; `2` inside a page. */
  headingLevel?: 1 | 2;
  description?: ReactNode;
  /** A Lucide icon, hidden from assistive technology. */
  icon?: ReactNode;
  /** Above the title, such as a badge. */
  eyebrow?: ReactNode;
  actions?: ReactNode;
  /** `page` centers the state in the viewport; `inline` shows it in the page flow. */
  layout?: "page" | "inline";
}>;
