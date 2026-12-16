import { Fragment } from "react";

import { metaListStyles } from "./meta-list.styles";
import type { MetaListProps } from "./meta-list.types";

/** Short facts with an icon each, separated by a dot, such as the exercise count and duration. */
export function MetaList({ items }: MetaListProps) {
  return (
    <span className={metaListStyles.root}>
      {items.map((item, index) => (
        <Fragment key={item.key}>
          {index > 0 ? <span aria-hidden="true">·</span> : null}
          <span className={metaListStyles.item}>
            {item.icon}
            {item.srLabel ? <span className="sr-only">{item.srLabel}</span> : null}
            {item.value}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
