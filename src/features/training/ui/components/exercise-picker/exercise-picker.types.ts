import type { CatalogOption } from "@/features/training/application/catalog.types";

export type ExercisePickerProps = Readonly<{
  /** Exercises already in the workout: shown as "in workout" and never added twice. */
  existingIds: readonly string[];
  /** Replacing and duplicating take a single choice; adding takes several. */
  mode?: "add" | "replace" | "duplicate";
  /** The muscle group the catalog opens with; the person can take the filter off. */
  initialGroup?: string;
  onConfirm: (items: readonly CatalogOption[]) => void;
  onCancel: () => void;
}>;

export type PickerTab = "all" | "recent" | "frequent" | "favorites";

export type PickerFilters = Readonly<{
  query: string;
  equipmentIds: readonly string[];
  groups: readonly string[];
  muscle: string;
  portion: string;
  role: string;
  /** The saved environment ID that hides exercises with missing required equipment. */
  environmentId: string;
  showAll: boolean;
}>;
