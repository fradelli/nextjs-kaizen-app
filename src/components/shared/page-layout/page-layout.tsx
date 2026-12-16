import { pageLayoutStyles } from "./page-layout.styles";
import type { PageLayoutProps } from "./page-layout.types";

/** The column of a content page: one width and one gap between its blocks in every page. */
export function PageLayout({ as: Element = "section", children, ...props }: PageLayoutProps) {
  return (
    <Element className={pageLayoutStyles.root} {...props}>
      {children}
    </Element>
  );
}
