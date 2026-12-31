export type SelectFieldOption = Readonly<{ value: string; label: string }>;

export type SelectFieldProps = Readonly<{
  id: string;
  options: readonly SelectFieldOption[];
  /** The chosen value; leave out for a form field that only has a first value. */
  value?: string;
  defaultValue?: string;
  /** The name under which a form sends the value. */
  name?: string;
  disabled?: boolean;
  className?: string;
  onChange?: (value: string) => void;
}>;
