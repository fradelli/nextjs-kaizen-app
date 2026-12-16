import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@fradelli/ui/empty";

import { pageStateStyles } from "./page-state.styles";
import type { PageStateProps } from "./page-state.types";

/** An empty, missing, or not-yet-built state, always built on the design system `Empty`. */
export function PageState({
  titleId,
  title,
  headingLevel = 2,
  description,
  icon,
  eyebrow,
  actions,
  layout = "inline",
}: PageStateProps) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const state = (
    <Empty>
      <EmptyHeader>
        {icon ? (
          <EmptyMedia variant="icon" aria-hidden="true">
            {icon}
          </EmptyMedia>
        ) : null}
        {eyebrow}
        <EmptyTitle>
          <Heading id={titleId}>{title}</Heading>
        </EmptyTitle>
        {description ? <EmptyDescription>{description}</EmptyDescription> : null}
      </EmptyHeader>
      {actions ? <EmptyContent>{actions}</EmptyContent> : null}
    </Empty>
  );
  return layout === "page" ? (
    <section className={pageStateStyles.page} aria-labelledby={titleId}>
      {state}
    </section>
  ) : (
    <section aria-labelledby={titleId}>{state}</section>
  );
}
