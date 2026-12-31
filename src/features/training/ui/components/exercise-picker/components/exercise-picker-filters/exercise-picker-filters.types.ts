import type { RefObject } from "react";

import type { CatalogResult } from "@/features/training/application/catalog.types";
import type { PickerFilters } from "../../exercise-picker.types";

export type ExercisePickerFiltersProps = Readonly<{
  sheet: "equipment" | "muscles";
  /** The filters in use when the panel opens. */
  filters: PickerFilters;
  result: CatalogResult;
  restoreFocusRef: RefObject<HTMLElement | null>;
  onApply: (next: PickerFilters) => void;
  onClose: () => void;
}>;
