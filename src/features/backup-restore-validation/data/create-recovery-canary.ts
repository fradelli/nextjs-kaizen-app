import "server-only";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaNutritionPlanRepository } from "../../nutrition/data/prisma-nutrition-plan-repository";
import type { ScheduleOutcome, ScheduleSaved } from "../../schedule/application/schedule-command";
import { PrismaScheduleRepository } from "../../schedule/data/prisma-schedule-repository";
import { PrismaTrainingPlanCatalogRepository } from "../../training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "../../training/data/prisma-training-plan-composition-repository";
import { BackupRestoreValidationError } from "../domain/backup-restore-validation.error";

const civilDate = new Date("2026-09-15T00:00:00.000Z");
const startedAt = new Date("2026-09-15T12:00:00.000Z");
const completedAt = new Date("2026-09-15T12:30:00.000Z");

/**
 * Fills the tables that the import leaves empty with synthetic records, so losing any table is
 * noticed. A new table must be filled here; until then the validation fails and names it.
 */
export async function createRecoveryCanary(client: PrismaClient): Promise<void> {
  const trainingActivation = await client.trainingPlanActivation.findFirst({
    where: { supersededAt: null },
  });
  // Records may use only the plans of their own workspace.
  const nutritionActivation = trainingActivation
    ? await client.nutritionPlanActivation.findFirst({
        where: { workspaceId: trainingActivation.workspaceId, supersededAt: null },
      })
    : null;
  if (!trainingActivation || !nutritionActivation)
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  const { workspaceId, trainingPlanVersionId } = trainingActivation;
  const { nutritionPlanVersionId } = nutritionActivation;
  const prescription = await client.trainingExerciseDefinition.findFirst({
    where: { trainingPlanVersionId },
    orderBy: [{ sessionDefinitionId: "asc" }, { ordinal: "asc" }],
  });
  const trainingSession = prescription
    ? await client.trainingSessionDefinition.findUnique({
        where: { id: prescription.sessionDefinitionId },
      })
    : undefined;
  const dayType = await client.nutritionDayTypeDefinition.findFirst({
    where: { nutritionPlanVersionId },
    orderBy: { ordinal: "asc" },
  });
  const dayTypeMeal = dayType
    ? await client.nutritionDayTypeMeal.findFirst({
        where: { nutritionPlanVersionId, dayTypeId: dayType.id },
        orderBy: { ordinal: "asc" },
      })
    : undefined;
  const meal = dayTypeMeal
    ? await client.mealDefinition.findUnique({ where: { id: dayTypeMeal.mealId } })
    : undefined;
  const option = meal
    ? await client.mealOptionDefinition.findFirst({
        where: {
          nutritionPlanVersionId,
          mealDefinitionId: meal.id,
        },
        orderBy: { ordinal: "asc" },
      })
    : undefined;
  const exercise = prescription
    ? await client.exerciseDefinition.findUnique({
        where: { id: prescription.exerciseDefinitionId },
      })
    : undefined;
  if (!trainingSession || !prescription || !exercise || !dayType || !meal || !option)
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  await client.$transaction(async (transaction) => {
    await transaction.pairingRateLimit.create({
      data: {
        workspaceId,
        bucketKey: "global",
        windowStartedAt: civilDate,
        attemptCount: 1,
        expiresAt: new Date("2026-09-15T00:15:00.000Z"),
      },
    });
    const trainingAssignment = await transaction.dailyTrainingAssignment.create({
      data: {
        workspaceId,
        civilDate,
        kind: "training",
        trainingPlanVersionId,
        mainSessionId: trainingSession.id,
      },
    });
    const trainingExecution = await transaction.trainingExecution.create({
      data: {
        workspaceId,
        assignmentId: trainingAssignment.id,
        trainingPlanVersionId,
        status: "in_progress",
      },
    });
    const exerciseExecution = await transaction.trainingExerciseExecution.create({
      data: {
        workspaceId,
        trainingExecutionId: trainingExecution.id,
        trainingPlanVersionId,
        sessionDefinitionId: prescription.sessionDefinitionId,
        exerciseDefinitionId: prescription.id,
        role: "main",
        itemStatus: "pending",
      },
    });
    await transaction.trainingSetExecution.create({
      data: {
        workspaceId,
        exerciseExecutionId: exerciseExecution.id,
        setNumber: 1,
        status: "pending",
      },
    });
    const nutritionAssignment = await transaction.dailyNutritionAssignment.create({
      data: {
        workspaceId,
        civilDate,
        nutritionPlanVersionId,
        dayTypeId: dayType.id,
      },
    });
    const mealExecution = await transaction.mealExecution.create({
      data: {
        workspaceId,
        assignmentId: nutritionAssignment.id,
        nutritionPlanVersionId,
        mealDefinitionId: meal.id,
        optionDefinitionId: option.id,
        status: "followed_plan",
      },
    });
    await transaction.mealExecutionReceipt.create({
      data: {
        workspaceId,
        operationId: randomUUID(),
        signature: "a".repeat(64),
        mealExecutionId: mealExecution.id,
        revision: 0,
      },
    });
    const activity = await transaction.trainingDayActivity.create({
      data: {
        workspaceId,
        civilDate,
        type: "structured_training",
        name: "Treino sintético",
        status: "completed",
        intensity: "high",
        energy: "energized",
        startedAt,
        completedAt,
        actualStartMinute: 540,
        actualEndMinute: 570,
        trainingPlanVersionId,
        sessionDefinitionId: trainingSession.id,
      },
    });
    await transaction.trainingActivityExecutionInterval.create({
      data: { workspaceId, activityId: activity.id, startedAt, endedAt: completedAt },
    });
    const activityExercise = await transaction.trainingActivityExerciseExecution.create({
      data: {
        workspaceId,
        activityId: activity.id,
        trainingPlanVersionId,
        sessionDefinitionId: prescription.sessionDefinitionId,
        exerciseDefinitionId: prescription.id,
        role: "main",
        completedAt,
      },
    });
    await transaction.trainingActivitySetExecution.create({
      data: {
        workspaceId,
        exerciseExecutionId: activityExercise.id,
        setNumber: 1,
        value: 8,
        loadKg: "42.5",
        confirmed: true,
      },
    });
    await transaction.trainingPickerPreferences.create({
      data: { workspaceId, value: { favorites: [exercise.exerciseId] } },
    });
    // No longer written by the app; kept for the previous builds.
    await transaction.planActivation.create({
      data: {
        domain: "training",
        logicalEnvironment: "local",
        trainingPlanVersionId,
        activatedAt: startedAt,
      },
    });
  });
  await createTrainingPlanCanary(client, {
    workspaceId,
    exerciseId: exercise.exerciseId,
    activePlanVersionId: trainingPlanVersionId,
    sessionId: trainingSession.sessionId,
  });
  await createNutritionPlanCanary(client, workspaceId);
  await createScheduleCanary(client, workspaceId);
  // Last, because a running workout blocks changes to the plans.
  await client.workoutRun.create({
    data: {
      workspaceId,
      activityId: randomUUID(),
      civilDate: "2026-09-15",
      startedAt,
      intervals: [],
    },
  });
}

async function createTrainingPlanCanary(
  client: PrismaClient,
  input: Readonly<{
    workspaceId: string;
    exerciseId: string;
    activePlanVersionId: string;
    sessionId: string;
  }>,
): Promise<void> {
  const { workspaceId } = input;
  const saved = await new PrismaTrainingPlanCompositionRepository(client).saveTrainingPlan({
    workspaceId,
    planId: randomUUID(),
    expectedRevision: null,
    idempotencyKey: randomUUID(),
    composition: {
      name: "Plano sintético",
      workouts: [
        {
          id: randomUUID(),
          role: "main",
          name: "Treino sintético",
          targetDurationMinutes: 30,
          shortDurationMinutes: null,
          intensity: null,
          notes: null,
          preparationIds: [],
          exercises: [
            {
              id: randomUUID(),
              exerciseId: input.exerciseId,
              priority: null,
              notes: null,
              block: null,
              sets: [
                {
                  id: randomUUID(),
                  kind: "work",
                  targetMinimum: 6,
                  targetMaximum: 8,
                  loadKg: null,
                  restSeconds: 60,
                },
              ],
            },
          ],
        },
      ],
    },
  });
  const renamed = await new PrismaTrainingPlanCatalogRepository(client).renameTrainingWorkout({
    workspaceId,
    planVersionId: input.activePlanVersionId,
    sessionId: input.sessionId,
    name: "Treino renomeado",
  });
  if (saved.status !== "saved" || renamed.status !== "saved")
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
}

async function createNutritionPlanCanary(client: PrismaClient, workspaceId: string): Promise<void> {
  const saved = await new PrismaNutritionPlanRepository(client).saveNutritionPlan({
    workspaceId,
    planId: randomUUID(),
    expectedRevision: null,
    idempotencyKey: randomUUID(),
    composition: { name: "Plano sintético", dayTypes: [], meals: [] },
  });
  if (saved.status !== "saved") throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
}

async function createScheduleCanary(client: PrismaClient, workspaceId: string): Promise<void> {
  const schedule = new PrismaScheduleRepository(client, workspaceId, () => startedAt);
  const operationId = randomUUID;
  const tag = saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "create_tag",
      name: "Etiqueta sintética",
      colorKey: "purple",
    }),
  );
  const list = saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "create_list",
      name: "Lista sintética",
      colorKey: "purple",
    }),
  );
  const todo = saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "create_todo",
      listId: list.id,
      title: "Tarefa sintética",
      estimatedMinutes: 30,
    }),
  );
  const activity = {
    title: "Bloco sintético",
    startsAt: "2026-09-16T12:00:00Z",
    endsAt: "2026-09-16T15:00:00Z",
    scheduledDate: null,
    tagId: tag.id,
  };
  const block = saved(
    await schedule.execute({ operationId: operationId(), kind: "create_activity", ...activity }),
  );
  saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "update_activity",
      activityId: block.id,
      expectedRevision: block.revision,
      ...activity,
      title: "Bloco sintético alterado",
      policy: "keep",
    }),
  );
  const updatedTodo = saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "update_todo",
      todoId: todo.id,
      expectedRevision: todo.revision,
      title: "Tarefa sintética alterada",
      estimatedMinutes: 30,
    }),
  );
  const reservation = saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "reserve_new",
      todoId: todo.id,
      expectedRevision: updatedTodo.revision,
      startsAt: "2026-09-16T16:00:00Z",
    }),
  );
  saved(
    await schedule.execute({
      operationId: operationId(),
      kind: "place_reservation",
      reservationId: reservation.id,
      expectedRevision: reservation.revision,
      startsAt: "2026-09-16T17:00:00Z",
      endsAt: "2026-09-16T17:30:00Z",
      parent: null,
    }),
  );
  await createScheduleHistoryCanary(client, {
    workspaceId,
    listId: list.id,
    todoId: todo.id,
    activityId: block.id,
    reservationId: reservation.id,
  });
}

/**
 * The app no longer writes these tables, but a backup must keep the rows they already have.
 * Remove this function together with the tables (KZ-E12-T43).
 */
async function createScheduleHistoryCanary(
  client: PrismaClient,
  input: Readonly<{
    workspaceId: string;
    listId: string;
    todoId: string;
    activityId: string;
    reservationId: string;
  }>,
): Promise<void> {
  const { workspaceId, listId, todoId, activityId, reservationId } = input;
  const previous = { workspaceId, revision: 0, snapshot: { synthetic: true } };
  const placement = await client.todoPlacementVersion.create({
    data: { workspaceId, todoId, listId, effectiveFrom: startedAt, colorKey: "purple" },
  });
  await client.todoReservation.update({
    where: { id: reservationId },
    data: { placementVersionId: placement.id },
  });
  await client.agendaActivityRevision.create({ data: { ...previous, entityId: activityId } });
  await client.todoRevision.create({ data: { ...previous, entityId: todoId } });
  await client.todoReservationRevision.create({ data: { ...previous, entityId: reservationId } });
}

function saved(outcome: ScheduleOutcome): ScheduleSaved {
  if (outcome.status !== "saved")
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  return outcome;
}
