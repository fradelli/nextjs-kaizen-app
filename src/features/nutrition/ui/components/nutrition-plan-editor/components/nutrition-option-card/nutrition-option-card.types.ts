import type { DraftOption } from "../../nutrition-plan-editor.types";

export type NutritionOptionCardProps = Readonly<{
  option: DraftOption;
  index: number;
  count: number;
  error: (key: string) => string | null;
  onChange: (option: DraftOption) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}>;
