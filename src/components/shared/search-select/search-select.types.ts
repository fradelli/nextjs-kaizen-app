export type SearchSelectGroup = Readonly<{ label: string; items: readonly string[] }>;

export type SearchSelectProps = Readonly<{
  id: string;
  groups: readonly SearchSelectGroup[];
  /** Empty when nothing is chosen. */
  value: string;
  placeholder: string;
  /** Shown when no option matches what was typed. */
  emptyLabel: string;
  className?: string;
  onChange: (value: string) => void;
}>;
