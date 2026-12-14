import type { TrainingExerciseHistory } from "../domain/training-day.types";
import { getTrainingPlan, type GetTrainingPlanDependencies } from "./get-training-plan";
import type {
  PublicTrainingSessionDto,
  TrainingDaySessionDto,
  TrainingPlanWorkoutDto,
} from "./training-dto";
import type { TrainingExerciseHistoryRepository } from "./training-repository";

export type GetTrainingPlanWorkoutDependencies = GetTrainingPlanDependencies &
  Readonly<{ history: TrainingExerciseHistoryRepository }>;

/**
 * One workout of a plan version shaped like the workout screen: no sets recorded yet, with the
 * workspace history of each exercise. `null` when the plan or the workout does not exist.
 */
export async function getTrainingPlanWorkout(
  dependencies: GetTrainingPlanWorkoutDependencies,
  input: Readonly<{ planVersionId: string; sessionId: string }>,
): Promise<TrainingPlanWorkoutDto | null> {
  const plan = await getTrainingPlan(dependencies, input);
  const session = plan?.sessions.find((candidate) => candidate.sessionId === input.sessionId);
  if (!plan || !session) return null;
  const warmup =
    session.assignmentRole === "main"
      ? (session.compatiblePreparationSessionIds
          .map((sessionId) => plan.sessions.find((candidate) => candidate.sessionId === sessionId))
          .find((candidate) => candidate?.assignmentRole === "preparation") ?? null)
      : null;
  const { workspaceId } = dependencies.resolveWorkspace();
  const exerciseIds = [
    ...new Set(
      [session, warmup].flatMap(
        (item) => item?.exercises.map((exercise) => exercise.exerciseId) ?? [],
      ),
    ),
  ];
  const history = await dependencies.history.listTrainingExerciseHistory(workspaceId, exerciseIds);
  return Object.freeze({
    plan,
    workout: projectPlanWorkoutSession(session, history),
    warmup: warmup ? projectPlanWorkoutSession(warmup, history) : null,
  });
}

/** A plan session shaped like a workout screen session that has not started. */
export function projectPlanWorkoutSession(
  session: PublicTrainingSessionDto,
  history: readonly TrainingExerciseHistory[],
): TrainingDaySessionDto {
  return Object.freeze({
    role: session.assignmentRole,
    sessionId: session.sessionId,
    name: session.name,
    targetDurationMinutes: session.targetDurationMinutes,
    shortDurationMinutes: session.shortDurationMinutes,
    intensity: session.intensity,
    notes: session.notes,
    exercises: Object.freeze(
      session.exercises.map((exercise) =>
        Object.freeze({
          ...exercise,
          executionId: null,
          status: "pending" as const,
          comment: null,
          revision: null,
          // Main workouts show one empty set per prescribed set, as the workout screen does.
          sets: Object.freeze(
            session.assignmentRole === "main"
              ? Array.from({ length: exercise.prescribedSets }, (_, index) =>
                  Object.freeze({
                    setNumber: index + 1,
                    status: "pending" as const,
                    value: null,
                    leftValue: null,
                    rightValue: null,
                    directionValues: null,
                    loadKg: null,
                    revision: null,
                  }),
                )
              : [],
          ),
          history: Object.freeze(
            history.filter(
              (item) =>
                item.exerciseId === exercise.exerciseId &&
                item.unit === exercise.dose.unit &&
                item.scope === exercise.dose.scope &&
                item.loadApplicable === exercise.loadApplicable,
            ),
          ),
        }),
      ),
    ),
  });
}
