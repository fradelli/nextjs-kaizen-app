import type {
  ExercisePickerPreferences,
  ExercisePickerPreferencesChange,
} from "@/features/training/application/exercise-picker-preferences";
import type { PickerFilters } from "../../exercise-picker.types";

export type ExercisePickerEnvironmentProps = Readonly<{
  environments: ExercisePickerPreferences["environments"];
  filters: PickerFilters;
  onFilters: (next: PickerFilters) => void;
  /** Rejects when the preference could not be kept. */
  onChange: (change: ExercisePickerPreferencesChange) => Promise<void>;
}>;
