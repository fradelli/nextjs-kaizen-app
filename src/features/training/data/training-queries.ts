import "server-only";

import { getDatabaseClient } from "@/lib/db/client";
import { getServerEnvironment } from "@/lib/env/server";
import { resolveFixedWorkspace } from "@/lib/security/workspace";
import { getActiveTrainingPlan } from "../application/get-active-training-plan";
import { getPublicTrainingPlan } from "../application/get-public-training-plan";
import { getTrainingPlan } from "../application/get-training-plan";
import { getTrainingPlanWorkout } from "../application/get-training-plan-workout";
import { listTrainingPlans } from "../application/list-training-plans";
import { getTodayScheduledTrainingStarts } from "../application/resolve-scheduled-training-starts";
import { getTrainingDay } from "../application/get-training-day";
import { getTrainingWeek } from "../application/get-training-week";
import type {
  TrainingPlanWorkoutDto,
  PublicTrainingPlanDto,
  ScheduledTrainingStartsDto,
  TrainingDayDto,
  TrainingDayPageQueryResult,
  TrainingPlanDetailDto,
  TrainingPlanListItemDto,
} from "../application/training-dto";
import { TrainingProjectionError } from "../domain/training-projection.error";
import { PrismaTrainingPlanCatalogRepository } from "./prisma-training-plan-catalog-repository";
import { PrismaTrainingRepository } from "./prisma-training-repository";

export async function queryPublicTrainingPlan(): Promise<PublicTrainingPlanDto> {
  const environment = getServerEnvironment();

  return getPublicTrainingPlan({
    repository: new PrismaTrainingRepository(getDatabaseClient()),
    environment: environment.APP_ENV,
  });
}

export async function queryTrainingPlanList(): Promise<readonly TrainingPlanListItemDto[]> {
  const environment = getServerEnvironment();

  return listTrainingPlans({
    repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
    environment: environment.APP_ENV,
    resolveWorkspace: resolveFixedWorkspace,
  });
}

export async function queryTrainingPlan(
  planVersionId: string,
): Promise<TrainingPlanDetailDto | null> {
  const environment = getServerEnvironment();

  return getTrainingPlan(
    {
      repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
      environment: environment.APP_ENV,
      resolveWorkspace: resolveFixedWorkspace,
    },
    { planVersionId },
  );
}

export async function queryActiveTrainingPlan(): Promise<TrainingPlanDetailDto | null> {
  const environment = getServerEnvironment();

  return getActiveTrainingPlan({
    repository: new PrismaTrainingPlanCatalogRepository(getDatabaseClient()),
    environment: environment.APP_ENV,
    resolveWorkspace: resolveFixedWorkspace,
  });
}

export async function queryTrainingPlanWorkout(
  planVersionId: string,
  sessionId: string,
): Promise<TrainingPlanWorkoutDto | null> {
  const repository = new PrismaTrainingPlanCatalogRepository(getDatabaseClient());

  return getTrainingPlanWorkout(
    {
      repository,
      history: repository,
      environment: getServerEnvironment().APP_ENV,
      resolveWorkspace: resolveFixedWorkspace,
    },
    { planVersionId, sessionId },
  );
}

/**
 * Today's scheduled plan workouts. A schedule that cannot be projected offers none, and starting
 * then adds the workout instead of opening it.
 */
export async function queryTodayScheduledTrainingStarts(): Promise<ScheduledTrainingStartsDto> {
  const environment = getServerEnvironment();

  try {
    return await getTodayScheduledTrainingStarts({
      repository: new PrismaTrainingRepository(getDatabaseClient(), environment.APP_ENV),
      environment: environment.APP_ENV,
      resolveWorkspace: resolveFixedWorkspace,
    });
  } catch (error) {
    if (error instanceof TrainingProjectionError) return {};
    throw error;
  }
}

export async function queryFixedWorkspaceTrainingDay(civilDate: string): Promise<TrainingDayDto> {
  const environment = getServerEnvironment();

  return getTrainingDay(
    {
      repository: new PrismaTrainingRepository(getDatabaseClient()),
      environment: environment.APP_ENV,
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
  const environment = getServerEnvironment();
  return getTrainingWeek(
    {
      repository: new PrismaTrainingRepository(getDatabaseClient(), environment.APP_ENV),
      environment: environment.APP_ENV,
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
