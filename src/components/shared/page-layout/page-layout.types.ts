import type { ComponentProps } from "react";

export type PageLayoutProps = Readonly<
  Pick<ComponentProps<"section">, "aria-labelledby" | "children"> & {
    /** `article` for a page about one thing, such as a plan; `section` otherwise. */
    as?: "section" | "article";
  }
>;
