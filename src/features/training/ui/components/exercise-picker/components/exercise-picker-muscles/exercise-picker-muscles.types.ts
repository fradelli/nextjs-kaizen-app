import type { CatalogResult } from "@/features/training/application/catalog.types";
import type { PickerFilters } from "../../exercise-picker.types";

export type ExercisePickerMusclesProps = Readonly<{
  result: CatalogResult;
  filters: PickerFilters;
  /** What was typed in the search of the panel. */
  query: string;
  onChange: (change: Partial<PickerFilters>) => void;
}>;
