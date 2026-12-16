import type { ReactNode } from "react";

export type MetaListItem = Readonly<{
  key: string;
  /** A Lucide icon, hidden from assistive technology. */
  icon?: ReactNode;
  /** Read before the value by assistive technology only, such as "Planned duration:". */
  srLabel?: string;
  value: ReactNode;
}>;

export type MetaListProps = Readonly<{ items: readonly MetaListItem[] }>;
