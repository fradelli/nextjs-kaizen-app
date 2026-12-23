import type { ReactNode } from "react";

export type DateStepLinkProps = Readonly<{
  href: string;
  label: string;
  /** Without it, the link navigates as usual. */
  navigate?: (href: string) => void;
  className?: string;
  children: ReactNode;
}>;
