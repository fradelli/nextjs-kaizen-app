export type NutritionOrderButtonsProps = Readonly<{
  /** What the buttons move or remove, for their accessible names. */
  name: string;
  index: number;
  count: number;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}>;
