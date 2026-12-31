import type { CatalogOption } from "@/features/training/application/catalog.types";

export type ExercisePickerItemProps = Readonly<{
  option: CatalogOption;
  /** The names of the equipment the exercise uses. */
  equipment: readonly string[];
  /** The place in the selection, from 1; `0` when it is not selected. */
  order: number;
  /** A replacement takes one choice, so its order has no meaning. */
  single: boolean;
  inWorkout: boolean;
  favorite: boolean;
  onSelect: () => void;
  onFavorite: () => void;
}>;
