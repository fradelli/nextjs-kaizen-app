import "server-only";

import { getDatabaseClient } from "@/lib/db/client";
import { resolveFixedWorkspace } from "@/lib/security/workspace";
import { getActiveTrainingPlan } from "../application/get-active-training-plan";
import { getPublicTrainingPlan } from "../application/get-public-training-plan";
import { getTrainingPlan } from "../application/get-training-plan";
import { listTrainingPlans } from "../application/list-training-plans";
import { getTrainingDay } from "../application/get-training-day";
import { getTrainingWeek } from "../application/get-training-week";
import type {
  PublicTrainingPlanDto,
  TrainingActivityDto,
  TrainingDayDto,
  TrainingDayPageQueryResult,
  TrainingPlanDetailDto,
  TrainingPlanListItemDto,
} from "../application/training-dto";
import type { WorkoutActivityDto } from "../application/workout-activity.types";
import type { TrainingPlanWorkout } from "../domain/training-plan-composition.types";
import { TrainingProjectionError } from "../domain/training-projection.error";
import { PrismaTrainingPlanCatalogRepository } from "./prisma-training-plan-catalog-repository";
import { readVersionWorkout } from "./prisma-training-plan-composition-repository";
import { PrismaTrainingRepository } from "./prisma-training-repository";

export async function queryPublicTrainingPlan(): Promise<PublicTrainingPlanDto> {
  return getPublicTrainingPlan({
    repository: new PrismaTrainingRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  });
}

export async function queryTrainingPlanList(): Promise<readonly TrainingPlanListItemDto[]> {
  return listTrainingPlans({
    repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  });
}

export async function queryTrainingPlan(
  planVersionId: string,
): Promise<TrainingPlanDetailDto | null> {
  return getTrainingPlan(
    {
      repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
      resolveWorkspace: resolveFixedWorkspace,
    },
    { planVersionId },
  );
}

export async function queryActiveTrainingPlan(): Promise<TrainingPlanDetailDto | null> {
  return getActiveTrainingPlan({
    repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  });
}

/** The composition of the workout an activity follows, with the name it has now. */
export async function queryActivityWorkout(
  activity: TrainingActivityDto,
): Promise<TrainingPlanWorkout | null> {
  if (!activity.structured || !activity.planVersionId) return null;
  const { sessionId, name } = activity.structured.main;
  const workout = await readVersionWorkout(getDatabaseClient(), {
    workspaceId: resolveFixedWorkspace().workspaceId,
    planVersionId: activity.planVersionId,
    workoutId: sessionId,
  });
  return workout && { ...workout, name };
}

/** One workout of the schedule, or `null` when the day no longer has it. */
export async function queryWorkoutActivity(
  input: Readonly<{ activityId: string; civilDate: string }>,
): Promise<WorkoutActivityDto | null> {
  const result = await queryFixedWorkspaceTrainingDayPage(input.civilDate);
  if (result.status !== "ready") return null;
  const activity = result.day.activities.find((item) => item.id === input.activityId);
  const workout = activity && (await queryActivityWorkout(activity));
  return workout ? { activity, civilDate: input.civilDate, workout } : null;
}

export async function queryFixedWorkspaceTrainingDay(civilDate: string): Promise<TrainingDayDto> {
  return getTrainingDay(
    {
      repository: new PrismaTrainingRepository(getDatabaseClient()),
      resolveWorkspace: resolveFixedWorkspace,
    },
    { civilDate },
  );
}

export async function queryFixedWorkspaceTrainingWeek(
  civilDate: string,
  dayCount = 7,
  alignWeek = true,
) {
  return getTrainingWeek(
    {
      repository: new PrismaTrainingRepository(getDatabaseClient()),
      resolveWorkspace: resolveFixedWorkspace,
    },
    { civilDate },
    dayCount,
    alignWeek,
  );
}

export async function queryFixedWorkspaceTrainingDayPage(
  civilDate: string,
): Promise<TrainingDayPageQueryResult> {
  try {
    return { status: "ready", day: await queryFixedWorkspaceTrainingDay(civilDate) };
  } catch (error) {
    return trainingProjectionFailure(error);
  }
}

export async function queryFixedWorkspaceTrainingWeekPage(
  civilDate: string,
  dayCount = 7,
  alignWeek = true,
) {
  try {
    return {
      status: "ready" as const,
      week: await queryFixedWorkspaceTrainingWeek(civilDate, dayCount, alignWeek),
    };
  } catch (error) {
    return trainingProjectionFailure(error);
  }
}

function trainingProjectionFailure(
  error: unknown,
): Extract<TrainingDayPageQueryResult, { status: "invalid_data" }> {
  if (error instanceof TrainingProjectionError) {
    if (error.code === "TRAINING_DEFINITION_INVALID") {
      return { status: "invalid_data", reason: "definition_invalid" };
    }

    if (error.code === "TRAINING_REFERENCE_INVALID") {
      return { status: "invalid_data", reason: "reference_invalid" };
    }
  }

  throw error;
}
