import type { ReactNode } from "react";

export type SectionHeaderProps = Readonly<{
  /** Names the section through `aria-labelledby`. */
  id: string;
  title: ReactNode;
  /** Section actions on the right, such as an add button. */
  actions?: ReactNode;
}>;
