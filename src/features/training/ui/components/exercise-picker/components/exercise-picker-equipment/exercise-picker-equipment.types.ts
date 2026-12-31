import type { CatalogEquipment } from "@/features/training/domain/catalog.types";
import type { EquipmentGroup } from "@/features/training/domain/catalog-equipment-groups";

export type ExercisePickerEquipmentProps = Readonly<{
  equipment: readonly CatalogEquipment[];
  chosen: readonly string[];
  /** What was typed in the search of the panel. */
  query: string;
  /** The open category; none shows the categories. */
  group: EquipmentGroup | null;
  onChange: (chosen: readonly string[]) => void;
  onOpenGroup: (group: EquipmentGroup) => void;
}>;
