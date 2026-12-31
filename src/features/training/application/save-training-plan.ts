import {
  normalizeTrainingPlanComposition,
  validateTrainingPlanComposition,
} from "../domain/training-plan-composition.rules";
import { parseCivilDate } from "../domain/training-day.rules";
import type { CivilDate } from "../domain/training-day.types";
import { TrainingProjectionError } from "../domain/training-projection.error";
import type { TrainingPlanComposition } from "../domain/training-plan-composition.types";
import type {
  SaveTrainingPlanResult,
  TrainingPlanCompositionSnapshot,
} from "./training-plan-composition.types";
import { orderTrainingPlanSessionsForReading } from "./order-training-plan-sessions";
import type { TrainingPlanCompositionRepository } from "./training-repository";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const planIdPattern = /^[A-Za-z0-9_.:-]{1,200}$/;

export type TrainingPlanCompositionDependencies = Readonly<{
  repository: TrainingPlanCompositionRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
}>;

export type SaveTrainingPlanInput = Readonly<{
  planId: string;
  expectedRevision: number | null;
  idempotencyKey: string;
  composition: TrainingPlanComposition;
  /** The scheduled workout the plan was edited from. */
  activity?: Readonly<{ activityId: string; civilDate: string }>;
  /** Accepts a plan without a name, such as an imported one, and leaves it without one. */
  allowUnnamed?: boolean;
}>;

function readCivilDate(value: string): CivilDate | null {
  try {
    return parseCivilDate(value);
  } catch (error) {
    if (error instanceof TrainingProjectionError) return null;
    throw error;
  }
}

/**
 * Create a plan, or replace the composition of one, in a single transaction. The workspace comes
 * from the server; the plan ID, expected revision, and idempotency key from the editor.
 */
export async function saveTrainingPlan(
  dependencies: TrainingPlanCompositionDependencies,
  input: SaveTrainingPlanInput,
): Promise<SaveTrainingPlanResult> {
  const creating = input.expectedRevision === null;
  if (creating ? !uuidPattern.test(input.planId) : !planIdPattern.test(input.planId))
    return invalid("planId");
  if (
    input.expectedRevision !== null &&
    (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0)
  )
    return invalid("expectedRevision");
  if (!uuidPattern.test(input.idempotencyKey)) return invalid("idempotencyKey");

  const civilDate = input.activity ? readCivilDate(input.activity.civilDate) : null;
  if (input.activity && (!civilDate || !uuidPattern.test(input.activity.activityId)))
    return invalid("activity");

  const composition = normalizeTrainingPlanComposition(input.composition);
  const exerciseIds = new Set(
    composition.workouts.flatMap((workout) => workout.exercises.map((item) => item.exerciseId)),
  );
  const options = await dependencies.repository.findTrainingPlanExerciseOptions([...exerciseIds]);
  const rules = new Map(options.map((option) => [option.exerciseId, option]));
  const issues = validateTrainingPlanComposition(composition, rules).filter(
    (issue) =>
      !(
        input.allowUnnamed &&
        issue.itemId === null &&
        issue.field === "name" &&
        issue.code === "required"
      ),
  );
  if (issues.length > 0) return { status: "invalid", issues };

  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.saveTrainingPlan({
    workspaceId,
    planId: input.planId,
    expectedRevision: input.expectedRevision,
    idempotencyKey: input.idempotencyKey.toLowerCase(),
    composition,
    ...(input.activity && civilDate
      ? { activity: { activityId: input.activity.activityId, civilDate } }
      : {}),
  });
}

/**
 * The current composition of the plan that the address names, with the revision to save
 * against. An address of an earlier composition opens the current one.
 */
export async function getTrainingPlanComposition(
  dependencies: TrainingPlanCompositionDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<TrainingPlanCompositionSnapshot | null> {
  if (!uuidPattern.test(input.planVersionId)) return null;
  const { workspaceId } = dependencies.resolveWorkspace();
  const found = await dependencies.repository.findTrainingPlanComposition({
    workspaceId,
    planVersionId: input.planVersionId,
  });
  if (!found) return null;
  // The same order as the plan page: main workouts first, then warm-ups.
  const workouts = orderTrainingPlanSessionsForReading(
    found.composition.workouts.map((workout) => ({ workout, assignmentRole: workout.role })),
  ).map((entry) => entry.workout);
  return Object.freeze({
    ...found,
    composition: Object.freeze({ ...found.composition, workouts: Object.freeze(workouts) }),
  });
}

function invalid(field: string): SaveTrainingPlanResult {
  return { status: "invalid", issues: [{ itemId: null, field, code: "invalid" }] };
}
