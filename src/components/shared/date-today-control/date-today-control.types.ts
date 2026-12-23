export type DateTodayControlProps = Readonly<{
  href: string;
  label: string;
  /** Today is on screen: the control shows as current and is disabled. */
  isToday: boolean;
  /** Without it, the link navigates as usual. */
  navigate?: (href: string) => void;
  /** Shows the tooltip with the "T" shortcut; the shortcut works either way. */
  tooltip?: boolean;
}>;
