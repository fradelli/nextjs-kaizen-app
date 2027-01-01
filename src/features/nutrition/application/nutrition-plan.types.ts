import type {
  NutritionPlanComposition,
  NutritionPlanCompositionIssue,
} from "../domain/nutrition-plan-composition.types";

export type SaveNutritionPlanCommand = Readonly<{
  workspaceId: string;
  /** The plan ID; a new plan gets a UUID once, when the person starts creating it. */
  planId: string;
  /** `null` creates the plan; otherwise the revision the edit started from. */
  expectedRevision: number | null;
  /** One key per save attempt: repeating it repeats the first result. */
  idempotencyKey: string;
  composition: NutritionPlanComposition;
}>;

export type SaveNutritionPlanResult =
  | Readonly<{ status: "saved"; planId: string; revision: number; planVersionId: string }>
  | Readonly<{ status: "invalid"; issues: readonly NutritionPlanCompositionIssue[] }>
  /** Another save changed the plan first, or a plan with this ID already exists. */
  | Readonly<{ status: "conflict"; currentRevision: number }>
  /** The idempotency key was already used for a different save. */
  | Readonly<{ status: "key_reused" }>
  | Readonly<{ status: "not_found" }>
  /** The plan is active and the save would leave it without a day type, meal, and option. */
  | Readonly<{ status: "incomplete_active" }>;

export type ActivateNutritionPlanResult = Readonly<{
  /** `incomplete`: the plan has no day type with a meal that has an option. */
  status: "saved" | "unchanged" | "not_found" | "invalid" | "incomplete";
}>;

export type DeleteNutritionPlanResult = Readonly<{
  /** `active_plan`: the active plan is not deleted; another plan becomes active first. */
  status: "saved" | "not_found" | "invalid" | "active_plan";
}>;

export type RenameNutritionPlanResult = Readonly<{
  /** `invalid`: the name is empty or too long. */
  status: "saved" | "invalid" | "not_found" | "conflict" | "failed";
}>;

/** A plan as the editor opens it: its current content and the revision to save against. */
export type NutritionPlanCompositionSnapshot = Readonly<{
  planId: string;
  planVersionId: string;
  revision: number;
  active: boolean;
  /** `false` for a plan written in the app: it is never shown as reviewed. */
  imported: boolean;
  composition: NutritionPlanComposition;
}>;

/** A plan as the list shows it. */
export type NutritionPlanListItem = Readonly<{
  planId: string;
  planVersionId: string;
  /** Empty when the plan was never named. */
  name: string;
  active: boolean;
  imported: boolean;
  dayTypeCount: number;
  mealCount: number;
  /** Whether the plan has a day type with a meal that has an option, so it can be activated. */
  activatable: boolean;
  createdAt?: number;
  /** Missing while the person never ordered the plan. */
  position?: number;
}>;

export type OrderNutritionPlansInput = Readonly<{
  /** Every plan of the list, from the top. */
  planIds: readonly string[];
  /** The version that becomes the main plan in the same save, or `null`. */
  activate: string | null;
}>;

export interface NutritionPlanRepository {
  listNutritionPlans(workspaceId: string): Promise<readonly NutritionPlanListItem[]>;
  saveNutritionPlan(command: SaveNutritionPlanCommand): Promise<SaveNutritionPlanResult>;
  findNutritionPlanComposition(
    input: Readonly<{ workspaceId: string; planVersionId: string }>,
  ): Promise<NutritionPlanCompositionSnapshot | null>;
  activateNutritionPlan(
    input: Readonly<{ workspaceId: string; planVersionId: string }>,
  ): Promise<ActivateNutritionPlanResult>;
  orderNutritionPlans(
    input: OrderNutritionPlansInput & Readonly<{ workspaceId: string }>,
  ): Promise<ActivateNutritionPlanResult>;
  deleteNutritionPlan(
    input: Readonly<{ workspaceId: string; planVersionId: string }>,
  ): Promise<DeleteNutritionPlanResult>;
}

export type NutritionPlanDependencies = Readonly<{
  repository: NutritionPlanRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
}>;
