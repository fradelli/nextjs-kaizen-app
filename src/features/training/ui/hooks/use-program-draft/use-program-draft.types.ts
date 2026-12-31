import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { SaveTrainingPlanResult } from "@/features/training/application/training-plan-composition.types";
import type {
  ProgramEditorSave,
  ProgramEditorSnapshot,
} from "@/features/training/ui/components/program-editor/program-editor.types";

export type UseProgramDraftInput = Readonly<{
  /** `null` creates a program. */
  snapshot: ProgramEditorSnapshot | null;
  /** The catalog items the composition already uses. */
  catalog: readonly CatalogOption[];
  save: ProgramEditorSave;
  /** The scheduled workout the program is edited from; a save keeps its address alive. */
  activity?: Readonly<{ activityId: string; civilDate: string }>;
  /** The run lock of a new program, which has no snapshot to carry it. */
  lock?: Readonly<{ runLocked: boolean; resumeHref: string | null }>;
  onSaved: (result: Extract<SaveTrainingPlanResult, { status: "saved" }>) => void;
}>;
