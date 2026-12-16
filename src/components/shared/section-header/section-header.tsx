import { sectionHeaderStyles } from "./section-header.styles";
import type { SectionHeaderProps } from "./section-header.types";

/** The title of a section inside a page, one size for every section, with optional actions. */
export function SectionHeader({ id, title, actions }: SectionHeaderProps) {
  return (
    <div className={sectionHeaderStyles.root}>
      <h2 id={id} className={sectionHeaderStyles.title}>
        {title}
      </h2>
      {actions}
    </div>
  );
}
