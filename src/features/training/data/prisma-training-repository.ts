import { hasPerformedTrainingSetMeasures } from "../domain/training-set-execution.rules";
import {
  ensureScheduledTrainingDayInTransaction,
  readScheduledTrainingDay,
} from "./ensure-scheduled-training-day";
import {
  activityScheduleInclude,
  recordTrainingActivityReschedule,
} from "./training-activity-rescheduling";
import { parseTrainingExerciseBlock } from "./parse-training-exercise-block";
import "server-only";

import { isSameTrainingSport } from "../domain/training-sport.rules";
import { supportsRetrospectiveTrainingRecord } from "../domain/training-retrospective-record.rules";
import { hasTrainingActivityStarted } from "../domain/training-edit-window";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  parseCivilDate,
  parseDirectionValues,
  parseNormalizedTrainingDose,
  readNullableStringProperty,
  readStringArrayProperty,
  toCivilDateDatabaseValue,
  toCivilDateString,
} from "../domain/training-day.rules";
import { formatPlannedClock, planTrainingStartToday } from "../domain/training-schedule-time";
import type {
  CivilDate,
  TrainingActivitySnapshot,
  TrainingDaySnapshot,
  TrainingEnvironment,
  TrainingPlanSnapshot,
  TrainingPlanSummarySnapshot,
  TrainingSessionSnapshot,
  NormalizedTrainingDose,
} from "../domain/training-day.types";
import type {
  TrainingMutationResult,
  AddTrainingActivityCommand,
  ControlTrainingActivityCommand,
  TrainingActivityExecutionInput,
  DeleteTrainingActivityCommand,
  SaveTrainingActivityExerciseCommand,
  StartTrainingWorkoutCommand,
  StartTrainingWorkoutResult,
  UpdateTrainingActivityCommand,
} from "../application/training-mutation.types";
import { TrainingProjectionError } from "../domain/training-projection.error";
import type {
  FindTrainingDayInput,
  TrainingPlanCatalogRepository,
  TrainingRepository,
  TrainingWorkoutStartRepository,
} from "../application/training-repository";
import { mapPrismaTrainingAssignment, mapPrismaTrainingPlan } from "./prisma-training.mapper";
import { trainingAssignmentInclude, trainingPlanInclude } from "./prisma-training-repository.types";
import { ensureScheduledTrainingDay } from "./ensure-scheduled-training-day";

type TrainingReadClient = PrismaClient | Prisma.TransactionClient;
type TrainingDayActivityRow = Prisma.TrainingDayActivityGetPayload<{
  include: {
    plan: { include: typeof trainingPlanInclude };
    session: {
      include: { trainingExerciseDefinition_session: { include: { exercise: true } } };
    };
    preparationSession: {
      include: { trainingExerciseDefinition_session: { include: { exercise: true } } };
    };
    intervals: true;
    exerciseExecutions: { include: { sets: true } };
    preparations: true;
  };
}>;

export class PrismaTrainingRepository
  implements TrainingRepository, TrainingPlanCatalogRepository, TrainingWorkoutStartRepository
{
  constructor(
    private readonly client: PrismaClient,
    private readonly environment: TrainingEnvironment = "local",
  ) {}

  async ensureScheduledTrainingDay(input: FindTrainingDayInput): Promise<void> {
    await ensureScheduledTrainingDay(this.client, input);
  }

  async findActiveTrainingPlan(
    environment: TrainingEnvironment,
  ): Promise<TrainingPlanSnapshot | null> {
    return findActiveTrainingPlan(this.client, environment);
  }

  async findTrainingDay(input: FindTrainingDayInput): Promise<TrainingDaySnapshot> {
    return this.client.$transaction(
      async (transaction) => {
        const activePlan = await findActiveTrainingPlan(transaction, input.environment);
        const schedule = await readScheduledTrainingDay(transaction, input);
        const assignment = await transaction.dailyTrainingAssignment.findUnique({
          where: {
            workspaceId_civilDate: {
              workspaceId: input.workspaceId,
              civilDate: toCivilDateDatabaseValue(input.civilDate),
            },
          },
          include: trainingAssignmentInclude,
        });
        const persistedActivities = await transaction.trainingDayActivity.findMany({
          where: {
            workspaceId: input.workspaceId,
            civilDate: toCivilDateDatabaseValue(input.civilDate),
            deletedAt: null,
            role: "primary",
          },
          orderBy: [{ plannedStartMinute: "asc" }, { createdAt: "asc" }],
          include: {
            plan: { include: trainingPlanInclude },
            session: {
              include: {
                trainingExerciseDefinition_session: {
                  orderBy: { ordinal: "asc" },
                  include: { exercise: true },
                },
              },
            },
            preparationSession: {
              include: {
                trainingExerciseDefinition_session: {
                  orderBy: { ordinal: "asc" },
                  include: { exercise: true },
                },
              },
            },
            intervals: { orderBy: { startedAt: "asc" } },
            exerciseExecutions: {
              include: { sets: { orderBy: { setNumber: "asc" } } },
            },
            preparations: {
              where: { deletedAt: null },
              orderBy: [{ plannedStartMinute: "asc" }, { createdAt: "asc" }],
            },
          },
        });

        const activities = [...persistedActivities, ...projectScheduledActivities(schedule)].sort(
          (left, right) =>
            (left.plannedStartMinute ?? 1440) - (right.plannedStartMinute ?? 1440) ||
            left.createdAt.getTime() - right.createdAt.getTime() ||
            left.id.localeCompare(right.id),
        );
        if (
          assignment &&
          (assignment.kind === "training" || assignment.kind === "mobility") &&
          activities.length === 0
        ) {
          const removedActivity = await transaction.trainingDayActivity.findFirst({
            where: {
              workspaceId: input.workspaceId,
              civilDate: toCivilDateDatabaseValue(input.civilDate),
              role: "primary",
              deletedAt: { not: null },
            },
            select: { id: true },
          });
          if (!removedActivity) {
            throw new TrainingProjectionError(
              "TRAINING_REFERENCE_INVALID",
              "A programação atribuída não possui atividade correspondente.",
            );
          }
        }

        const historyExerciseIds = [
          ...new Set(
            activities.flatMap(
              (activity) =>
                activity.session?.trainingExerciseDefinition_session.map(
                  (prescription) => prescription.exercise.exerciseId,
                ) ?? [],
            ),
          ),
        ];
        const prior = await transaction.trainingActivityExerciseExecution.findMany({
          where: {
            workspaceId: input.workspaceId,
            prescription: { exercise: { exerciseId: { in: historyExerciseIds } } },
            role: "main",
            activity: {
              workspaceId: input.workspaceId,
              deletedAt: null,
              status: "completed",
              civilDate: { lte: toCivilDateDatabaseValue(input.civilDate) },
            },
          },
          orderBy: [{ activity: { civilDate: "desc" } }, { createdAt: "desc" }, { id: "desc" }],
          include: {
            sets: { orderBy: { setNumber: "asc" } },
            prescription: { include: { exercise: true } },
            activity: { select: { civilDate: true, startedAt: true } },
          },
        });
        const history = prior.map((item) => {
          const dose = parseNormalizedTrainingDose(item.prescription.normalizedDose);
          return {
            date: item.activity.civilDate.toISOString().slice(0, 10),
            activityId: item.activityId,
            startedAt: item.activity.startedAt?.toISOString() ?? null,
            exerciseId: item.prescription.exercise.exerciseId,
            unit: dose.unit,
            scope: dose.scope,
            loadApplicable: item.prescription.exercise.loadApplicable,
            sets: item.sets.map((set) => ({
              setNumber: set.setNumber,
              kind: set.kind as "work" | "warmup",
              confirmed: set.confirmed,
              status:
                (set.confirmed ??
                isSetResultPerformed(
                  {
                    ...set,
                    directionValues: parseDirectionValues(set.directionValues),
                    value: set.value,
                    loadKg: set.loadKg?.toString() ?? null,
                  },
                  dose,
                ))
                  ? ("completed" as const)
                  : ("skipped" as const),
              value: set.value,
              leftValue: set.leftValue,
              rightValue: set.rightValue,
              directionValues: parseDirectionValues(set.directionValues),
              loadKg: set.loadKg?.toString() ?? null,
              revision: set.revision,
            })),
          };
        });
        history.sort((a, b) =>
          (b.startedAt ?? `${b.date}T00:00:00.000Z`).localeCompare(
            a.startedAt ?? `${a.date}T00:00:00.000Z`,
          ),
        );
        return Object.freeze({
          activePlan,
          plannedRestReason:
            schedule?.assignment.kind === "rest" ? schedule.assignment.reason : null,
          assignment: assignment ? mapPrismaTrainingAssignment(assignment) : null,
          activities: Object.freeze(
            activities.map((activity) => ({
              ...mapTrainingActivity(activity),
              history: history.filter(
                (item) =>
                  item.activityId !== activity.id &&
                  (item.startedAt && activity.startedAt
                    ? item.startedAt < activity.startedAt.toISOString()
                    : item.date < input.civilDate),
              ),
            })),
          ),
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        maxWait: 10_000,
        timeout: 15_000,
      },
    );
  }

  async addTrainingActivity(input: AddTrainingActivityCommand): Promise<TrainingMutationResult> {
    return executePrismaMutation(async () => {
      const activityData = validateActivitySchedule(input);
      if ("status" in activityData) return activityData;
      return runTrainingMutationTransaction(this.client, async (transaction) => {
        const definition = await resolveActivityDefinition(transaction, input);
        if ("status" in definition) return definition;
        const activity = await createManualTrainingActivity(
          transaction,
          input,
          activityData,
          definition,
        );
        return saved(activity.revision);
      });
    });
  }

  async listTrainingPlans(
    environment: TrainingEnvironment,
  ): Promise<readonly TrainingPlanSummarySnapshot[]> {
    const activePlan = await findActiveTrainingPlanRow(this.client, environment);
    const plans = await this.client.trainingPlanVersion.findMany({
      orderBy: [{ planId: "asc" }, { version: "asc" }],
      select: {
        id: true,
        planId: true,
        version: true,
        _count: {
          select: { trainingSessionDefinition_plan: { where: { assignmentRole: "main" } } },
        },
      },
    });
    return Object.freeze(
      plans.map((plan) =>
        Object.freeze({
          databaseId: plan.id,
          planId: plan.planId,
          version: plan.version,
          workoutCount: plan._count.trainingSessionDefinition_plan,
          active: plan.id === activePlan?.id,
        }),
      ),
    );
  }

  async findTrainingPlanVersion(
    planVersionId: string,
    environment: TrainingEnvironment,
  ): Promise<Readonly<{ plan: TrainingPlanSnapshot; active: boolean }> | null> {
    const plan = await this.client.trainingPlanVersion.findUnique({
      where: { id: planVersionId },
      include: trainingPlanInclude,
    });
    if (!plan) return null;
    const activePlan = await findActiveTrainingPlanRow(this.client, environment);
    return Object.freeze({ plan: mapPrismaTrainingPlan(plan), active: plan.id === activePlan?.id });
  }

  async startTrainingWorkout(
    input: StartTrainingWorkoutCommand,
  ): Promise<StartTrainingWorkoutResult> {
    // The request ID becomes the activity ID, so a replay finds the first attempt instead of adding.
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.client.$transaction(
          (transaction) => startTrainingWorkoutInTransaction(transaction, input),
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        const code = readErrorCode(error);
        if (code !== "P2002" && code !== "P2034") throw error;
        if (attempt >= 2) return conflict();
      }
    }
  }

  async updateTrainingActivity(
    input: UpdateTrainingActivityCommand,
  ): Promise<TrainingMutationResult> {
    return executePrismaMutation(async () => {
      const activityData = validateActivitySchedule(input);
      if ("status" in activityData) return activityData;
      return runTrainingMutationTransaction(
        this.client,
        async (transaction) => {
          await materializeProjectedActivity(transaction, input, this.environment);
          const existing = await transaction.trainingDayActivity.findFirst({
            where: { ...activityMutationWhere(input), role: "primary" },
            include: activityScheduleInclude,
          });
          if (!existing) return conflictOrMissingActivity(transaction, input);
          const targetDate = input.targetCivilDate ?? input.civilDate;
          const moving = targetDate !== input.civilDate;
          const preservePreparation =
            input.type === existing.type &&
            input.type !== "structured_training" &&
            (input.preparationSessionId === "keep" ||
              (typeof input.preparationSessionId === "string" &&
                input.preparationSessionId === existing.preparationSession?.sessionId) ||
              (input.preparationSessionId === undefined && input.sport === existing.sport));
          const preserveSession =
            input.type === "structured_training" &&
            existing.type === input.type &&
            existing.session?.sessionId === input.sessionId;
          const definition = preserveSession
            ? {
                name: existing.name,
                trainingPlanVersionId: existing.trainingPlanVersionId,
                sessionDefinitionId: existing.sessionDefinitionId,
                preparationSessionDefinitionId: existing.preparationSessionDefinitionId,
              }
            : preservePreparation
              ? {
                  trainingPlanVersionId: existing.trainingPlanVersionId,
                  sessionDefinitionId: existing.sessionDefinitionId,
                  preparationSessionDefinitionId: existing.preparationSessionDefinitionId,
                }
              : await resolveActivityDefinition(transaction, input);
          if ("status" in definition) return definition;
          if (moving)
            await ensureScheduledTrainingDayInTransaction(transaction, {
              workspaceId: input.workspaceId,
              civilDate: targetDate,
              environment: input.environment,
            });
          const result = await transaction.trainingDayActivity.updateMany({
            where: { ...activityMutationWhere(input), role: "primary" },
            data: {
              ...activityData,
              ...definition,
              ...(input.preparationSessionId === null &&
              input.type === existing.type &&
              (input.type === "specific_training" || input.type === "sport_practice")
                ? { trainingPlanVersionId: existing.trainingPlanVersionId }
                : {}),
              revision: { increment: 1 },
              ...(moving
                ? { civilDate: toCivilDateDatabaseValue(targetDate), assignmentId: null }
                : {}),
            },
          });
          if (!result.count) return conflictOrMissingActivity(transaction, input);
          const preparationEnd = activityData.plannedStartMinute;
          if (
            input.type === "mobility" ||
            input.type === "structured_training" ||
            definition.preparationSessionDefinitionId ||
            input.preparationSessionId === null ||
            (input.preparationSessionId === "keep" && existing.preparations.length === 0)
          ) {
            await transaction.trainingDayActivity.updateMany({
              where: {
                workspaceId: input.workspaceId,
                parentActivityId: input.activityId,
                deletedAt: null,
              },
              data: { deletedAt: new Date(), revision: { increment: 1 } },
            });
          } else {
            const preparation = await transaction.trainingDayActivity.findFirst({
              where: {
                workspaceId: input.workspaceId,
                parentActivityId: input.activityId,
                deletedAt: null,
              },
            });
            const preparationData = {
              name: input.sport ? `Aquecimento de ${input.sport}` : "Mobilidade pré-treino",
              sport: input.sport,
              plannedStartMinute: Math.max(0, preparationEnd - 10),
              plannedEndMinute: preparationEnd,
            };
            if (preparation) {
              await transaction.trainingDayActivity.update({
                where: { id: preparation.id },
                data: { ...preparationData, revision: { increment: 1 } },
              });
            } else {
              await transaction.trainingDayActivity.create({
                data: {
                  workspaceId: input.workspaceId,
                  civilDate: toCivilDateDatabaseValue(input.civilDate),
                  type: "mobility",
                  role: "preparation",
                  parentActivityId: input.activityId,
                  ...preparationData,
                },
              });
            }
          }
          if (moving) await recordTrainingActivityReschedule(transaction, existing, targetDate);
          return saved(input.expectedRevision + 1);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    });
  }

  async controlTrainingActivity(
    input: ControlTrainingActivityCommand,
  ): Promise<TrainingMutationResult> {
    return executePrismaMutation(() =>
      runTrainingMutationTransaction(this.client, async (transaction) => {
        if (input.action === "record_completed") {
          await materializeProjectedActivity(transaction, input, this.environment);
          return recordCompletedExternalActivity(transaction, input, new Date());
        }
        if (input.action === "complete") {
          if (!input.executionDraft) {
            return invalid("A finalização exige o rascunho completo da atividade.");
          }
          await materializeProjectedActivity(transaction, input, this.environment);
          return completeTrainingActivityFromDraft(
            transaction,
            input,
            input.executionDraft,
            new Date(),
          );
        }

        const activity = await transaction.trainingDayActivity.findFirst({
          where: activityMutationWhere(input),
          select: { status: true, type: true },
        });
        if (!activity) return conflictOrMissingActivity(transaction, input);
        if (activity.status !== "completed") {
          return invalid("Somente uma atividade concluída aceita correção da avaliação.");
        }
        if (activity.type !== "mobility" && (!input.intensity || !input.energy)) {
          return invalid("Informe a intensidade e a energia percebidas.");
        }
        const comment = normalizeComment(input.comment);
        if (comment && comment.length > 1000) {
          return invalid("O comentário deve ter no máximo 1.000 caracteres.", "comment");
        }
        const updated = await transaction.trainingDayActivity.updateMany({
          where: activityMutationWhere(input),
          data: {
            intensity: activity.type === "mobility" ? null : input.intensity,
            energy: activity.type === "mobility" ? null : input.energy,
            comment,
            revision: { increment: 1 },
          },
        });
        return updated.count ? saved(input.expectedRevision + 1) : conflict();
      }),
    );
  }

  async saveTrainingActivityExercise(
    input: SaveTrainingActivityExerciseCommand,
  ): Promise<TrainingMutationResult> {
    return executePrismaMutation(() =>
      runTrainingMutationTransaction(this.client, async (transaction) => {
        const resolved = await resolveActivityPrescription(transaction, input);
        if ("status" in resolved) return resolved;
        const comment = normalizeComment(input.comment);
        if (comment && comment.length > 1000) {
          return invalid("O comentário deve ter no máximo 1.000 caracteres.", "comment");
        }
        const setValidation = validateCompleteExerciseSetInput(
          input,
          resolved.prescription.sets,
          parseNormalizedTrainingDose(resolved.prescription.normalizedDose),
        );
        if (setValidation) return setValidation;
        const normalizedSets = [];
        for (const setInput of input.sets) {
          const loadKg = normalizeLoad(
            setInput.loadKg,
            resolved.prescription.exercise.loadApplicable,
          );
          if ("status" in loadKg) return loadKg;
          normalizedSets.push({
            setInput: {
              ...setInput,
              confirmed: hasPerformedTrainingSetMeasures(
                setInput,
                parseNormalizedTrainingDose(resolved.prescription.normalizedDose),
                resolved.prescription.exercise.loadApplicable,
              ),
            },
            loadKg: loadKg.value,
          });
        }
        const existing = await transaction.trainingActivityExerciseExecution.findUnique({
          where: {
            workspaceId_activityId_exerciseDefinitionId_role: {
              workspaceId: input.workspaceId,
              activityId: input.activityId,
              exerciseDefinitionId: resolved.prescription.id,
              role: input.role,
            },
          },
        });
        if (existing && existing.revision !== input.expectedRevision) return conflict();
        if (!existing && input.expectedRevision !== null) return conflict();
        const execution = existing
          ? await transaction.trainingActivityExerciseExecution.update({
              where: { id: existing.id },
              data: {
                completedAt: input.completed ? new Date() : null,
                comment,
                revision: { increment: 1 },
              },
            })
          : await transaction.trainingActivityExerciseExecution.create({
              data: {
                workspaceId: input.workspaceId,
                activityId: input.activityId,
                trainingPlanVersionId: resolved.activity.trainingPlanVersionId!,
                sessionDefinitionId: resolved.session.id,
                exerciseDefinitionId: resolved.prescription.id,
                role: input.role,
                completedAt: input.completed ? new Date() : null,
                comment,
              },
            });
        for (const { setInput, loadKg } of normalizedSets) {
          const data = {
            kind: setInput.kind ?? "work",
            confirmed: setInput.confirmed ?? null,
            value: setInput.value,
            leftValue: setInput.leftValue,
            rightValue: setInput.rightValue,
            directionValues: setInput.directionValues
              ? (setInput.directionValues as Prisma.InputJsonValue)
              : Prisma.DbNull,
            loadKg,
          };
          await transaction.trainingActivitySetExecution.upsert({
            where: {
              workspaceId_exerciseExecutionId_setNumber: {
                workspaceId: input.workspaceId,
                exerciseExecutionId: execution.id,
                setNumber: setInput.setNumber,
              },
            },
            create: {
              workspaceId: input.workspaceId,
              exerciseExecutionId: execution.id,
              setNumber: setInput.setNumber,
              ...data,
            },
            update: { ...data, revision: { increment: 1 } },
          });
        }
        return saved(execution.revision);
      }),
    );
  }

  async deleteTrainingActivity(
    input: DeleteTrainingActivityCommand,
  ): Promise<TrainingMutationResult> {
    return executePrismaMutation(async () => {
      return runTrainingMutationTransaction(this.client, async (transaction) => {
        await materializeProjectedActivity(transaction, input, this.environment);
        const activity = await transaction.trainingDayActivity.findFirst({
          where: activityMutationWhere(input),
          select: { status: true },
        });
        if (!activity) return conflictOrMissingActivity(transaction, input);
        if (activity.status === "completed") {
          return invalid("Uma atividade concluída não pode ser excluída.");
        }
        if (activity.status === "in_progress" || activity.status === "paused") {
          return invalid("Finalize a execução antes de remover esta atividade.");
        }
        const result = await transaction.trainingDayActivity.updateMany({
          where: activityMutationWhere(input),
          data: { deletedAt: new Date(), revision: { increment: 1 } },
        });
        if (!result.count) return conflictOrMissingActivity(transaction, input);
        await transaction.trainingDayActivity.updateMany({
          where: {
            workspaceId: input.workspaceId,
            parentActivityId: input.activityId,
            deletedAt: null,
          },
          data: { deletedAt: new Date(), revision: { increment: 1 } },
        });
        return saved(input.expectedRevision + 1);
      });
    });
  }
}

async function findActiveTrainingPlanRow(
  client: TrainingReadClient,
  environment: TrainingEnvironment,
) {
  const activation = await client.planActivation.findFirst({
    where: { domain: "training", logicalEnvironment: environment, supersededAt: null },
    orderBy: { activatedAt: "desc" },
    include: { trainingPlan: { include: trainingPlanInclude } },
  });
  return activation?.trainingPlan ?? null;
}

/**
 * Warm-up of a structured workout: the first compatible warm-up when no choice is sent (or the
 * editor keeps the current one), none for `null`, or the chosen warm-up of the active plan.
 */
function resolveStructuredPreparation(
  plan: NonNullable<Awaited<ReturnType<typeof findActiveTrainingPlanRow>>>,
  session: NonNullable<
    Awaited<ReturnType<typeof findActiveTrainingPlanRow>>
  >["trainingSessionDefinition_plan"][number],
  choice: string | null | undefined,
) {
  if (choice === null) return null;
  const preparations = plan.trainingSessionDefinition_plan.filter(
    (candidate) => candidate.assignmentRole === "preparation",
  );
  if (choice === undefined || choice === "keep") {
    const compatibleIds = readStringIds(session.compatiblePreparationSessionIds);
    return preparations.find((candidate) => compatibleIds.includes(candidate.sessionId)) ?? null;
  }
  return preparations.find((candidate) => candidate.sessionId === choice) ?? "invalid";
}

async function createManualTrainingActivity(
  transaction: Prisma.TransactionClient,
  input: AddTrainingActivityCommand,
  activityData: Exclude<ReturnType<typeof validateActivitySchedule>, ReturnType<typeof invalid>>,
  definition: Exclude<
    Awaited<ReturnType<typeof resolveActivityDefinition>>,
    ReturnType<typeof invalid>
  >,
  activityId?: string,
) {
  const activity = await transaction.trainingDayActivity.create({
    data: {
      ...(activityId ? { id: activityId } : {}),
      workspaceId: input.workspaceId,
      civilDate: toCivilDateDatabaseValue(input.civilDate),
      source: "manual",
      ...activityData,
      ...definition,
    },
  });
  if (
    input.type !== "mobility" &&
    input.type !== "structured_training" &&
    !definition.preparationSessionDefinitionId &&
    input.preparationSessionId === undefined
  ) {
    const preparationEnd = activityData.plannedStartMinute;
    await transaction.trainingDayActivity.create({
      data: {
        workspaceId: input.workspaceId,
        civilDate: toCivilDateDatabaseValue(input.civilDate),
        type: "mobility",
        role: "preparation",
        parentActivityId: activity.id,
        name: input.sport ? `Aquecimento de ${input.sport}` : "Mobilidade pré-treino",
        sport: input.sport,
        plannedStartMinute: Math.max(0, preparationEnd - 10),
        plannedEndMinute: preparationEnd,
      },
    });
  }
  return activity;
}

/**
 * Start a plan workout today: replay the same request, open the workout already scheduled today
 * and not finished, or add it at the nearest quarter hour through the add-activity path.
 */
async function startTrainingWorkoutInTransaction(
  transaction: Prisma.TransactionClient,
  input: StartTrainingWorkoutCommand,
): Promise<StartTrainingWorkoutResult> {
  const civilDate = toCivilDateDatabaseValue(input.civilDate);
  const replay = await transaction.trainingDayActivity.findFirst({
    where: { id: input.requestId, workspaceId: input.workspaceId },
    select: { civilDate: true, deletedAt: true },
  });
  if (replay) {
    return replay.deletedAt
      ? notFound("Este treino foi removido da agenda.")
      : started(input.requestId, toCivilDateString(replay.civilDate), false);
  }
  const plan = await findActiveTrainingPlanRow(transaction, input.environment);
  const session = plan?.trainingSessionDefinition_plan.find(
    (candidate) => candidate.sessionId === input.sessionId && candidate.assignmentRole === "main",
  );
  if (!plan || !session) {
    return invalid("O treino selecionado não pertence ao plano ativo.", "sessionId");
  }
  const scheduled = await transaction.trainingDayActivity.findFirst({
    where: {
      workspaceId: input.workspaceId,
      civilDate,
      role: "primary",
      type: "structured_training",
      deletedAt: null,
      status: { notIn: ["completed", "skipped"] },
      session: { sessionId: input.sessionId },
    },
    orderBy: [{ plannedStartMinute: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  if (scheduled) return started(scheduled.id, input.civilDate, false);
  const schedule = await readScheduledTrainingDay(transaction, input);
  const projected = schedule?.activities.find(
    (activity) =>
      activity.type === "structured_training" &&
      schedule.plan.trainingSessionDefinition_plan.find(
        (candidate) => candidate.id === activity.sessionDefinitionId,
      )?.sessionId === input.sessionId,
  );
  if (projected?.id) return started(projected.id, input.civilDate, false);

  const interval = planTrainingStartToday(input.currentMinute, session.targetDurationMinutes);
  const command: AddTrainingActivityCommand = {
    workspaceId: input.workspaceId,
    environment: input.environment,
    civilDate: input.civilDate,
    type: "structured_training",
    name: session.name,
    sport: null,
    sessionId: input.sessionId,
    preparationSessionId: input.preparationSessionId,
    plannedStartTime: formatPlannedClock(interval.plannedStartMinute),
    plannedEndTime: formatPlannedClock(interval.plannedEndMinute),
  };
  const activityData = validateActivitySchedule(command);
  if ("status" in activityData) return activityData;
  const definition = await resolveActivityDefinition(transaction, command);
  if ("status" in definition) return definition;
  await createManualTrainingActivity(
    transaction,
    command,
    activityData,
    definition,
    input.requestId,
  );
  return started(input.requestId, input.civilDate, true);
}

function started(
  activityId: string,
  civilDate: string,
  created: boolean,
): StartTrainingWorkoutResult {
  return { status: "started", activityId, civilDate: parseCivilDate(civilDate), created };
}

async function recordCompletedExternalActivity(
  transaction: Prisma.TransactionClient,
  input: ControlTrainingActivityCommand,
  now: Date,
): Promise<TrainingMutationResult> {
  const activity = await transaction.trainingDayActivity.findFirst({
    where: activityMutationWhere(input),
    select: { type: true, status: true, role: true, startedAt: true, plannedStartMinute: true },
  });
  if (!activity) return conflictOrMissingActivity(transaction, input);
  if (!supportsRetrospectiveTrainingRecord(activity.type) || activity.role !== "primary") {
    return invalid(
      "Somente práticas esportivas e treinos específicos aceitam registro retrospectivo.",
    );
  }
  if (activity.status !== "scheduled" || activity.startedAt || input.executionDraft) {
    return invalid(
      "O registro retrospectivo exige uma atividade ainda não iniciada, sem rascunho.",
    );
  }
  if (!hasTrainingActivityStarted(input.civilDate, activity.plannedStartMinute, now)) {
    return invalid("Só é possível registrar a atividade depois do horário de início.");
  }
  if (!input.intensity || !input.energy) {
    return invalid("Informe a intensidade e a disposição para registrar.");
  }
  const comment = normalizeComment(input.comment);
  if (comment && comment.length > 1000) {
    return invalid("O comentário deve ter no máximo 1.000 caracteres.", "comment");
  }
  const updated = await transaction.trainingDayActivity.updateMany({
    where: { ...activityMutationWhere(input), status: "scheduled" },
    data: {
      status: "completed",
      intensity: input.intensity,
      energy: input.energy,
      comment,
      revision: { increment: 1 },
    },
  });
  return updated.count ? saved(input.expectedRevision + 1) : conflict();
}

async function completeTrainingActivityFromDraft(
  transaction: Prisma.TransactionClient,
  input: ControlTrainingActivityCommand,
  draft: TrainingActivityExecutionInput,
  now: Date,
): Promise<TrainingMutationResult> {
  if (
    draft.activityId !== input.activityId ||
    draft.civilDate !== input.civilDate ||
    draft.expectedRevision !== input.expectedRevision
  ) {
    return invalid("O rascunho não pertence a esta atividade.");
  }
  const activity = await loadActivityForMutation(
    transaction,
    input.workspaceId,
    input.civilDate,
    input.activityId,
  );
  if (!activity) return notFound("A atividade não foi encontrada.");
  const replay =
    activity.status === "completed" &&
    activity.revision === input.expectedRevision + 1 &&
    Boolean(input.completionRequestedAt) &&
    draft.status === "paused" &&
    activity.startedAt?.getTime() === Date.parse(draft.startedAt);
  if (!replay && activity.revision !== input.expectedRevision) return conflict();
  if (supportsRetrospectiveTrainingRecord(activity.type) && activity.status === "scheduled") {
    return invalid("Use o registro retrospectivo para esta atividade externa.");
  }
  if (
    activity.status !== "scheduled" &&
    activity.status !== "in_progress" &&
    activity.status !== "paused" &&
    !replay
  )
    return invalid("Esta atividade não pode ser finalizada novamente.");
  const persistedIntervals =
    activity.status === "scheduled"
      ? []
      : await transaction.trainingActivityExecutionInterval.findMany({
          where: { workspaceId: input.workspaceId, activityId: activity.id },
          orderBy: { startedAt: "asc" },
        });
  if (activity.type !== "mobility" && (!input.intensity || !input.energy)) {
    return invalid("Informe a intensidade e a disposição para finalizar.");
  }

  const start = Date.parse(draft.startedAt);
  const limit = now.getTime() + 120_000;
  if (
    !Number.isFinite(start) ||
    start > limit ||
    (activity.status === "scheduled" && start < now.getTime() - 7 * 86_400_000) ||
    (activity.status !== "scheduled" && start !== activity.startedAt?.getTime())
  ) {
    return invalid("O horário inicial do rascunho é inválido.");
  }
  if (persistedIntervals.length > draft.intervals.length) {
    return invalid("O rascunho não preserva o histórico do cronômetro.");
  }
  for (const [index, persisted] of persistedIntervals.entries()) {
    const candidate = draft.intervals[index];
    if (
      !candidate ||
      Date.parse(candidate.startedAt) !== persisted.startedAt.getTime() ||
      (persisted.endedAt && Date.parse(candidate.endedAt ?? "") !== persisted.endedAt.getTime()) ||
      (!persisted.endedAt &&
        candidate.endedAt !== null &&
        Date.parse(candidate.endedAt) < persisted.startedAt.getTime())
    )
      return invalid("O histórico anterior do cronômetro foi alterado.");
  }
  let previousEnd = start;
  const intervals: { startedAt: Date; endedAt: Date }[] = [];
  for (const [index, interval] of draft.intervals.entries()) {
    const intervalStart = Date.parse(interval.startedAt);
    const intervalEnd = interval.endedAt === null ? now.getTime() : Date.parse(interval.endedAt);
    if (
      !Number.isFinite(intervalStart) ||
      !Number.isFinite(intervalEnd) ||
      intervalStart < previousEnd ||
      intervalEnd < intervalStart ||
      intervalEnd > limit ||
      (interval.endedAt === null &&
        (draft.status !== "in_progress" || index !== draft.intervals.length - 1))
    ) {
      return invalid("Os intervalos do cronômetro são inválidos.");
    }
    intervals.push({ startedAt: new Date(intervalStart), endedAt: new Date(intervalEnd) });
    previousEnd = intervalEnd;
  }
  if (
    intervals[0]?.startedAt.getTime() !== start ||
    (draft.status === "paused" && draft.intervals.some((interval) => interval.endedAt === null))
  ) {
    return invalid("O início ou estado do cronômetro é inválido.");
  }

  const completionInstant =
    input.completionRequestedAt === undefined ? now : new Date(input.completionRequestedAt);
  if (
    input.completionRequestedAt !== undefined &&
    (!Number.isFinite(completionInstant.getTime()) ||
      completionInstant.getTime() < start ||
      completionInstant.getTime() < previousEnd ||
      completionInstant.getTime() > limit ||
      draft.status !== "paused" ||
      draft.intervals.some((interval) => interval.endedAt === null))
  )
    return invalid("O horário de encerramento do treino é inválido.");

  const prescriptions = [
    ...(activity.preparationSession?.trainingExerciseDefinition_session.map((prescription) => ({
      prescription,
      session: activity.preparationSession!,
      role: "preparation" as const,
    })) ?? []),
    ...(activity.session?.trainingExerciseDefinition_session.map((prescription) => ({
      prescription,
      session: activity.session!,
      role: "main" as const,
    })) ?? []),
  ];
  if (Object.keys(draft.exercises).length !== prescriptions.length) {
    return invalid("O rascunho não contém todos os exercícios previstos.");
  }
  const exercisesToSave = [];
  for (const { prescription, session, role } of prescriptions) {
    const key = `${role}:${prescription.exercise.exerciseId}`;
    const exercise = draft.exercises[key];
    if (
      !exercise ||
      exercise.role !== role ||
      exercise.exerciseId !== prescription.exercise.exerciseId ||
      exercise.sessionId !== session.sessionId
    ) {
      return invalid("O rascunho contém um exercício que não pertence a esta atividade.");
    }
    const dose = parseNormalizedTrainingDose(prescription.normalizedDose);
    const sets = [];
    for (const set of exercise.sets) {
      const value = parseDraftInteger(set.value);
      const leftValue = parseDraftInteger(set.leftValue);
      const rightValue = parseDraftInteger(set.rightValue);
      const directionValues: Record<string, number> = {};
      for (const [direction, rawValue] of Object.entries(set.directionValues)) {
        const parsed = parseDraftInteger(rawValue);
        if (parsed === null) return invalid("Revise os valores das séries.");
        directionValues[direction] = parsed;
      }
      if (value === null || leftValue === null || rightValue === null)
        return invalid("Revise os valores das séries.");
      sets.push({
        kind: set.kind ?? "work",
        confirmed: hasPerformedTrainingSetMeasures(set, dose, prescription.exercise.loadApplicable),
        setNumber: set.setNumber,
        value,
        leftValue: dose.scope === "each_side" ? leftValue : set.leftValue === "" ? null : leftValue,
        rightValue:
          dose.scope === "each_side" ? rightValue : set.rightValue === "" ? null : rightValue,
        directionValues: Object.keys(directionValues).length ? directionValues : null,
        loadKg: set.loadKg.trim() || null,
      });
    }
    const command: SaveTrainingActivityExerciseCommand = {
      workspaceId: input.workspaceId,
      civilDate: input.civilDate,
      activityId: input.activityId,
      sessionId: session.sessionId,
      exerciseId: exercise.exerciseId,
      role,
      completed: exercise.completed,
      comment: exercise.comment,
      expectedRevision: null,
      sets,
    };
    const setError =
      role === "main"
        ? validateCompleteExerciseSetInput(command, prescription.sets, dose)
        : sets.length
          ? invalid("Aquecimento não aceita séries.", "sets")
          : null;
    if (setError) return setError;
    const normalizedSets = [];
    for (const set of sets) {
      const load = normalizeLoad(set.loadKg, prescription.exercise.loadApplicable);
      if ("status" in load) return load;
      normalizedSets.push({ ...set, loadKg: load.value });
    }
    exercisesToSave.push({ prescription, session, role, exercise, sets: normalizedSets });
  }

  if (replay) {
    if (
      persistedIntervals.length !== intervals.length ||
      activity.actualEndMinute !== saoPauloClockMinute(completionInstant) ||
      activity.comment !== normalizeComment(input.comment) ||
      activity.intensity !== (activity.type === "mobility" ? null : input.intensity) ||
      activity.energy !== (activity.type === "mobility" ? null : input.energy)
    )
      return conflict();
    const recorded = await transaction.trainingActivityExerciseExecution.findMany({
      where: { workspaceId: input.workspaceId, activityId: activity.id },
      include: { sets: true },
    });
    if (recorded.length !== exercisesToSave.length) return conflict();
    for (const item of exercisesToSave) {
      const previous = recorded.find(
        (entry) =>
          entry.exerciseDefinitionId === item.prescription.id &&
          entry.sessionDefinitionId === item.session.id &&
          entry.role === item.role,
      );
      if (
        !previous ||
        Boolean(previous.completedAt) !== item.exercise.completed ||
        previous.comment !== normalizeComment(item.exercise.comment) ||
        previous.sets.length !== item.sets.length
      )
        return conflict();
      const sets = new Map(previous.sets.map((set) => [set.setNumber, set]));
      for (const set of item.sets) {
        const stored = sets.get(set.setNumber);
        if (
          !stored ||
          stored.kind !== set.kind ||
          stored.confirmed !== set.confirmed ||
          stored.value !== set.value ||
          stored.leftValue !== set.leftValue ||
          stored.rightValue !== set.rightValue ||
          (set.loadKg === null
            ? stored.loadKg !== null
            : stored.loadKg?.equals(set.loadKg) !== true) ||
          JSON.stringify(
            Object.entries(parseDirectionValues(stored.directionValues) ?? {}).sort(),
          ) !== JSON.stringify(Object.entries(set.directionValues ?? {}).sort())
        )
          return conflict();
      }
    }
    return saved(activity.revision);
  }

  for (const [index, persisted] of persistedIntervals.entries()) {
    if (persisted.endedAt) continue;
    await transaction.trainingActivityExecutionInterval.update({
      where: { id: persisted.id },
      data: { endedAt: intervals[index]!.endedAt },
    });
  }
  await transaction.trainingActivityExecutionInterval.createMany({
    data: intervals.slice(persistedIntervals.length).map((interval) => ({
      workspaceId: input.workspaceId,
      activityId: activity.id,
      ...interval,
    })),
  });
  for (const item of exercisesToSave) {
    const existing = await transaction.trainingActivityExerciseExecution.findUnique({
      where: {
        workspaceId_activityId_exerciseDefinitionId_role: {
          workspaceId: input.workspaceId,
          activityId: activity.id,
          exerciseDefinitionId: item.prescription.id,
          role: item.role,
        },
      },
    });
    const execution = existing
      ? await transaction.trainingActivityExerciseExecution.update({
          where: { id: existing.id },
          data: {
            completedAt: item.exercise.completed ? now : null,
            comment: normalizeComment(item.exercise.comment),
            revision: { increment: 1 },
          },
        })
      : await transaction.trainingActivityExerciseExecution.create({
          data: {
            workspaceId: input.workspaceId,
            activityId: activity.id,
            trainingPlanVersionId: activity.trainingPlanVersionId!,
            sessionDefinitionId: item.session.id,
            exerciseDefinitionId: item.prescription.id,
            role: item.role,
            completedAt: item.exercise.completed ? now : null,
            comment: normalizeComment(item.exercise.comment),
          },
        });
    for (const set of item.sets) {
      const data = {
        kind: set.kind,
        confirmed: set.confirmed,
        value: set.value,
        leftValue: set.leftValue,
        rightValue: set.rightValue,
        directionValues: set.directionValues
          ? (set.directionValues as Prisma.InputJsonValue)
          : Prisma.DbNull,
        loadKg: set.loadKg,
      };
      await transaction.trainingActivitySetExecution.upsert({
        where: {
          workspaceId_exerciseExecutionId_setNumber: {
            workspaceId: input.workspaceId,
            exerciseExecutionId: execution.id,
            setNumber: set.setNumber,
          },
        },
        update: { ...data, revision: { increment: 1 } },
        create: {
          workspaceId: input.workspaceId,
          exerciseExecutionId: execution.id,
          setNumber: set.setNumber,
          ...data,
        },
      });
    }
  }
  const result = await transaction.trainingDayActivity.updateMany({
    where: activityMutationWhere(input),
    data: {
      status: "completed",
      startedAt: new Date(start),
      completedAt: now,
      actualStartMinute: saoPauloClockMinute(new Date(start)),
      actualEndMinute: saoPauloClockMinute(completionInstant),
      intensity: activity.type === "mobility" ? null : input.intensity,
      energy: activity.type === "mobility" ? null : input.energy,
      comment: normalizeComment(input.comment),
      revision: { increment: 1 },
    },
  });
  return result.count ? saved(input.expectedRevision + 1) : conflict();
}

function parseDraftInteger(value: string): number | null {
  if (value === "") return 0;
  if (!/^(0|[1-9]\d*)$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function saoPauloClockMinute(value: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

async function resolveActivityPrescription(
  client: Prisma.TransactionClient,
  input: SaveTrainingActivityExerciseCommand,
): Promise<
  | Readonly<{
      activity: NonNullable<Awaited<ReturnType<typeof loadActivityForMutation>>>;
      session: NonNullable<
        NonNullable<Awaited<ReturnType<typeof loadActivityForMutation>>>["session"]
      >;
      prescription: NonNullable<
        NonNullable<
          NonNullable<Awaited<ReturnType<typeof loadActivityForMutation>>>["session"]
        >["trainingExerciseDefinition_session"][number]
      >;
    }>
  | TrainingMutationResult
> {
  const activity = await loadActivityForMutation(
    client,
    input.workspaceId,
    input.civilDate,
    input.activityId,
  );
  if (!activity) return notFound("A atividade não foi encontrada.");
  if (activity.status !== "completed") {
    return invalid("Exercícios só podem ser corrigidos depois de finalizar a atividade.");
  }
  const session = input.role === "preparation" ? activity.preparationSession : activity.session;
  if (!session || session.sessionId !== input.sessionId || session.assignmentRole !== input.role) {
    return invalid("O exercício não pertence a esta atividade.");
  }
  const prescription = session.trainingExerciseDefinition_session.find(
    (candidate) => candidate.exercise.exerciseId === input.exerciseId,
  );
  if (!prescription) return invalid("O exercício não pertence a esta sessão.");
  return { activity, session, prescription };
}

function loadActivityForMutation(
  client: Prisma.TransactionClient,
  workspaceId: string,
  civilDate: CivilDate,
  activityId: string,
) {
  return client.trainingDayActivity.findFirst({
    where: {
      id: activityId,
      workspaceId,
      civilDate: toCivilDateDatabaseValue(civilDate),
      deletedAt: null,
      role: "primary",
    },
    include: {
      session: {
        include: {
          trainingExerciseDefinition_session: { include: { exercise: true } },
        },
      },
      preparationSession: {
        include: {
          trainingExerciseDefinition_session: { include: { exercise: true } },
        },
      },
      intervals: { orderBy: { startedAt: "asc" } },
    },
  });
}

function normalizeLoad(
  value: string | null,
  loadApplicable: boolean,
): Readonly<{ value: string | null }> | TrainingMutationResult {
  if (!loadApplicable && value !== null) {
    return invalid("Este exercício não aceita carga.", "loadKg");
  }
  if (
    value !== null &&
    (!/^\d+(?:[.,]\d{1,3})?$/.test(value) || Number(value.replace(",", ".")) < 0)
  ) {
    return invalid("Informe uma carga válida.", "loadKg");
  }
  return { value: value?.replace(",", ".") ?? null };
}

function readStringIds(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function normalizeComment(value: string | null): string | null {
  const normalized = value?.trim() ?? "";
  return normalized.length ? normalized : null;
}

function parseClockMinute(value: string): number | null {
  const match = /^(?<hour>\d{2}):(?<minute>\d{2})$/.exec(value);
  if (!match?.groups) return null;
  const hour = Number(match.groups.hour);
  const minute = Number(match.groups.minute);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 ? hour * 60 + minute : null;
}

async function materializeProjectedActivity(
  transaction: Prisma.TransactionClient,
  input: { workspaceId: string; civilDate: CivilDate; activityId: string },
  environment: TrainingEnvironment,
) {
  const existing = await transaction.trainingDayActivity.findFirst({
    where: { id: input.activityId, workspaceId: input.workspaceId },
    select: { id: true },
  });
  if (existing) return;
  const query = { ...input, environment };
  const schedule = await readScheduledTrainingDay(transaction, query);
  const activity = schedule?.activities.find((item) => item.id === input.activityId);
  if (!activity) return;
  await transaction.trainingDayActivity.create({ data: activity });
}

function projectScheduledActivities(
  schedule: Awaited<ReturnType<typeof readScheduledTrainingDay>>,
): TrainingDayActivityRow[] {
  if (!schedule) return [];
  return schedule.activities.map((activity) => ({
    id: activity.id,
    workspaceId: activity.workspaceId,
    civilDate: new Date(activity.civilDate),
    type: activity.type,
    source: "plan",
    role: "primary",
    status: "scheduled",
    name: activity.name,
    sport: activity.sport ?? null,
    plannedStartMinute: activity.plannedStartMinute ?? null,
    plannedEndMinute: activity.plannedEndMinute ?? null,
    actualStartMinute: null,
    actualEndMinute: null,
    startedAt: null,
    completedAt: null,
    intensity: null,
    energy: null,
    comment: null,
    revision: 0,
    deletedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    parentActivityId: null,
    assignmentId: null,
    trainingPlanVersionId: schedule.plan.id,
    sessionDefinitionId: activity.sessionDefinitionId ?? null,
    preparationSessionDefinitionId: activity.preparationSessionDefinitionId ?? null,
    plan: schedule.plan,
    session:
      schedule.plan.trainingSessionDefinition_plan.find(
        (session) => session.id === activity.sessionDefinitionId,
      ) ?? null,
    preparationSession:
      schedule.plan.trainingSessionDefinition_plan.find(
        (session) => session.id === activity.preparationSessionDefinitionId,
      ) ?? null,
    intervals: [],
    exerciseExecutions: [],
    preparations: [],
  }));
}

function mapTrainingActivity(activity: TrainingDayActivityRow): TrainingActivitySnapshot {
  return Object.freeze({
    id: activity.id,
    type: activity.type,
    source: activity.source,
    role: activity.role,
    name: activity.name,
    sport: activity.sport,
    status: activity.status,
    plannedStartMinute: activity.plannedStartMinute,
    plannedEndMinute: activity.plannedEndMinute,
    actualStartMinute: activity.actualStartMinute,
    actualEndMinute: activity.actualEndMinute,
    startedAt: activity.startedAt?.toISOString() ?? null,
    completedAt: activity.completedAt?.toISOString() ?? null,
    intensity: activity.intensity,
    energy: activity.energy,
    comment: activity.comment,
    revision: activity.revision,
    plan: activity.plan ? mapPrismaTrainingPlan(activity.plan) : null,
    session: activity.session ? mapActivitySession(activity.session) : null,
    preparationSession: activity.preparationSession
      ? mapActivitySession(activity.preparationSession)
      : null,
    exerciseExecutions: Object.freeze(
      activity.exerciseExecutions.map((execution) =>
        Object.freeze({
          id: execution.id,
          prescriptionId: execution.exerciseDefinitionId,
          sessionDatabaseId: execution.sessionDefinitionId,
          role: execution.role,
          itemStatus: execution.completedAt
            ? execution.sets.some(hasSetExecutionMeasurement)
              ? ("completed" as const)
              : ("skipped" as const)
            : ("pending" as const),
          comment: execution.comment,
          revision: execution.revision,
          sets: Object.freeze(
            execution.sets.map((set) =>
              Object.freeze({
                setNumber: set.setNumber,
                kind: set.kind as "warmup" | "work",
                confirmed: set.confirmed,
                status:
                  (set.confirmed ?? hasSetExecutionMeasurement(set))
                    ? ("completed" as const)
                    : ("skipped" as const),
                value: set.value,
                leftValue: set.leftValue,
                rightValue: set.rightValue,
                directionValues: parseDirectionValues(set.directionValues),
                loadKg: set.loadKg?.toString() ?? null,
                revision: set.revision,
              }),
            ),
          ),
        }),
      ),
    ),
    intervals: Object.freeze(
      activity.intervals.map((interval) =>
        Object.freeze({
          startedAt: interval.startedAt.toISOString(),
          endedAt: interval.endedAt?.toISOString() ?? null,
        }),
      ),
    ),
    preparations: Object.freeze(
      activity.preparations.map((preparation) =>
        mapTrainingActivity({
          ...preparation,
          plan: null,
          session: null,
          preparationSession: null,
          intervals: [],
          exerciseExecutions: [],
          preparations: [],
        }),
      ),
    ),
  });
}

function mapActivitySession(
  session: NonNullable<TrainingDayActivityRow["session"]>,
): TrainingSessionSnapshot {
  return Object.freeze({
    databaseId: session.id,
    sessionId: session.sessionId,
    name: session.name,
    targetDurationMinutes: session.targetDurationMinutes,
    shortDurationMinutes: session.shortDurationMinutes,
    intensity: session.intensity,
    notes: session.notes,
    assignmentRole: session.assignmentRole,
    compatiblePreparationSessionIds: readStringIds(session.compatiblePreparationSessionIds),
    exercises: Object.freeze(
      session.trainingExerciseDefinition_session.map((prescription) =>
        Object.freeze({
          prescriptionId: prescription.id,
          ordinal: prescription.ordinal,
          sets: prescription.sets,
          prescribedText: prescription.prescribedText,
          restSeconds: prescription.restSeconds,
          priority: prescription.priority,
          notes: prescription.notes,
          block: parseTrainingExerciseBlock(prescription),
          dose: parseNormalizedTrainingDose(prescription.normalizedDose),
          exercise: Object.freeze({
            exerciseId: prescription.exercise.exerciseId,
            name: prescription.exercise.namePt,
            measurementType: prescription.exercise.measurementType,
            loadApplicable: prescription.exercise.loadApplicable,
            loadUnit: prescription.exercise.loadUnit,
            instructions: readStringArrayProperty(prescription.exercise.definition, "how_to"),
            cues: readStringArrayProperty(prescription.exercise.definition, "cues"),
            risks: readNullableStringProperty(prescription.exercise.definition, "risks"),
          }),
        }),
      ),
    ),
  });
}

function validateActivitySchedule(
  input: AddTrainingActivityCommand | UpdateTrainingActivityCommand,
):
  | Readonly<{
      type: AddTrainingActivityCommand["type"];
      name: string;
      sport: string | null;
      plannedStartMinute: number;
      plannedEndMinute: number;
    }>
  | ReturnType<typeof invalid> {
  const name = input.name.trim();
  const sport = normalizeComment(input.sport);
  if (!name || name.length > 120) {
    return invalid("Informe um nome com até 120 caracteres.", "name");
  }
  if (sport && sport.length > 80) {
    return invalid("O esporte deve ter no máximo 80 caracteres.", "sport");
  }
  if ((input.type === "sport_practice" || input.type === "specific_training") && !sport) {
    return invalid("Informe o esporte relacionado à atividade.", "sport");
  }
  const plannedStartMinute = parseClockMinute(input.plannedStartTime);
  const plannedEndMinute = parseClockMinute(input.plannedEndTime);
  if (
    plannedStartMinute === null ||
    plannedEndMinute === null ||
    plannedEndMinute <= plannedStartMinute
  ) {
    return invalid("O horário planejado final deve ser posterior ao inicial.", "plannedEndTime");
  }
  if (plannedStartMinute % 15 || plannedEndMinute % 15) {
    return invalid("Use intervalos de 15 minutos.", "plannedEndTime");
  }
  return { type: input.type, name, sport, plannedStartMinute, plannedEndMinute };
}

async function resolveActivityDefinition(
  client: TrainingReadClient,
  input: AddTrainingActivityCommand | UpdateTrainingActivityCommand,
): Promise<
  | Readonly<{
      name?: string;
      trainingPlanVersionId: string | null;
      sessionDefinitionId: string | null;
      preparationSessionDefinitionId: string | null;
    }>
  | ReturnType<typeof invalid>
> {
  if (input.type !== "structured_training") {
    const sportName = input.sport;
    if (input.sessionId) {
      return invalid("Somente treino estruturado aceita uma sessão do plano.", "sessionId");
    }
    if (input.preparationSessionId !== undefined) {
      if (input.preparationSessionId === null)
        return {
          trainingPlanVersionId: null,
          sessionDefinitionId: null,
          preparationSessionDefinitionId: null,
        };
      if (input.type === "mobility")
        return invalid("Mobilidade não recebe aquecimento separado.", "preparationSessionId");
      const selectedPlan = await findActiveTrainingPlanRow(client, input.environment);
      const selectedPreparation = selectedPlan?.trainingSessionDefinition_plan.find(
        (session) =>
          session.sessionId === input.preparationSessionId &&
          session.assignmentRole === "preparation",
      );
      if (!selectedPlan || !selectedPreparation)
        return invalid("Selecione um aquecimento válido do plano ativo.", "preparationSessionId");
      return {
        trainingPlanVersionId: selectedPlan.id,
        sessionDefinitionId: null,
        preparationSessionDefinitionId: selectedPreparation.id,
      };
    }
    const plan =
      sportName && (input.type === "sport_practice" || input.type === "specific_training")
        ? await findActiveTrainingPlanRow(client, input.environment)
        : null;
    const entries =
      plan?.weeklySchedule &&
      typeof plan.weeklySchedule === "object" &&
      !Array.isArray(plan.weeklySchedule) &&
      "entries" in plan.weeklySchedule
        ? plan.weeklySchedule.entries
        : null;
    const matching = Array.isArray(entries)
      ? entries.find(
          (entry) =>
            typeof entry === "object" &&
            entry !== null &&
            "sport" in entry &&
            sportName !== null &&
            typeof entry.sport === "string" &&
            isSameTrainingSport(entry.sport, sportName) &&
            "preparation_session_id" in entry &&
            typeof entry.preparation_session_id === "string",
        )
      : null;
    const preparationId =
      matching && typeof matching === "object" && "preparation_session_id" in matching
        ? matching.preparation_session_id
        : null;
    const preparation =
      typeof preparationId === "string"
        ? plan?.trainingSessionDefinition_plan.find(
            (session) =>
              session.sessionId === preparationId && session.assignmentRole === "preparation",
          )
        : null;
    return {
      trainingPlanVersionId: preparation ? plan!.id : null,
      sessionDefinitionId: null,
      preparationSessionDefinitionId: preparation?.id ?? null,
    };
  }

  if (!input.sessionId) {
    return invalid("Selecione um treino estruturado.", "sessionId");
  }
  const plan = await findActiveTrainingPlanRow(client, input.environment);
  const session = plan?.trainingSessionDefinition_plan.find(
    (candidate) => candidate.sessionId === input.sessionId && candidate.assignmentRole === "main",
  );
  if (!plan || !session) {
    return invalid("O treino selecionado não pertence ao plano ativo.", "sessionId");
  }
  const preparation = resolveStructuredPreparation(plan, session, input.preparationSessionId);
  if (preparation === "invalid") {
    return invalid("Selecione um aquecimento válido do plano ativo.", "preparationSessionId");
  }
  return {
    name: session.name,
    trainingPlanVersionId: plan.id,
    sessionDefinitionId: session.id,
    preparationSessionDefinitionId: preparation?.id ?? null,
  };
}

function activityMutationWhere(input: {
  workspaceId: string;
  civilDate: CivilDate;
  activityId: string;
  expectedRevision: number;
}) {
  return {
    id: input.activityId,
    workspaceId: input.workspaceId,
    civilDate: toCivilDateDatabaseValue(input.civilDate),
    revision: input.expectedRevision,
    deletedAt: null,
  } as const;
}

async function conflictOrMissingActivity(
  client: TrainingReadClient,
  input: { workspaceId: string; civilDate: CivilDate; activityId: string },
): Promise<TrainingMutationResult> {
  const exists = await client.trainingDayActivity.findFirst({
    where: {
      id: input.activityId,
      workspaceId: input.workspaceId,
      civilDate: toCivilDateDatabaseValue(input.civilDate),
      deletedAt: null,
    },
    select: { id: true },
  });
  return exists ? conflict() : notFound("A atividade não foi encontrada.");
}

function validateCompleteExerciseSetInput(
  input: SaveTrainingActivityExerciseCommand,
  prescribedSetCount: number,
  dose: NormalizedTrainingDose,
): TrainingMutationResult | null {
  if (input.sets.every((set) => typeof set.confirmed === "boolean")) {
    if (
      input.sets.length > 100 ||
      input.sets.filter((set) => (set.kind ?? "work") === "work").length < prescribedSetCount ||
      new Set(input.sets.map((set) => set.setNumber)).size !== input.sets.length ||
      input.sets.some(
        (set) =>
          !Number.isInteger(set.setNumber) ||
          set.setNumber < 1 ||
          set.setNumber > 100 ||
          (set.confirmed && !isSetResultPerformed(set, dose)),
      )
    )
      return invalid("Revise as séries e suas medidas.", "sets");
    return null;
  }
  if (input.sets.length !== prescribedSetCount) {
    return invalid("Envie todas as séries prescritas ao salvar o exercício.", "sets");
  }
  const orderedSets = [...input.sets].sort((first, second) => first.setNumber - second.setNumber);
  if (orderedSets.some((set, index) => set.setNumber !== index + 1)) {
    return invalid("As séries devem ser únicas, consecutivas e começar em 1.", "sets");
  }
  let foundUnperformedSet = false;
  for (const set of orderedSets) {
    const performed = isSetResultPerformed(set, dose);
    if (performed && foundUnperformedSet) {
      return invalid("Uma série posterior não pode ser realizada antes da série anterior.", "sets");
    }
    if (!performed) foundUnperformedSet = true;
  }
  return null;
}

function isSetResultPerformed(
  set: Pick<
    SaveTrainingActivityExerciseCommand["sets"][number],
    "value" | "leftValue" | "rightValue" | "directionValues" | "loadKg"
  >,
  dose: NormalizedTrainingDose,
): boolean {
  return hasPerformedTrainingSetMeasures(set, dose);
}

function hasSetExecutionMeasurement(set: {
  value: number;
  leftValue: number | null;
  rightValue: number | null;
  directionValues: unknown;
}): boolean {
  if (set.value > 0 || (set.leftValue ?? 0) > 0 || (set.rightValue ?? 0) > 0) return true;
  const directions = parseDirectionValues(set.directionValues);
  return Object.values(directions ?? {}).some((value) => value > 0);
}

function saved(revision: number): TrainingMutationResult {
  return { status: "saved", revision };
}
function conflict(): Extract<TrainingMutationResult, { status: "conflict" }> {
  return {
    status: "conflict",
    message: "Este registro foi alterado em outra aba. Recarregue antes de tentar novamente.",
  };
}
function invalid(
  message: string,
  field?: string,
): Extract<TrainingMutationResult, { status: "invalid" }> {
  return { status: "invalid", message, ...(field ? { field } : {}) };
}
function notFound(
  message = "A programação desta data não foi encontrada.",
): Extract<TrainingMutationResult, { status: "not_found" }> {
  return { status: "not_found", message };
}

class TrainingMutationRollback extends Error {
  constructor(readonly result: TrainingMutationResult) {
    super("A operação de treino precisa ser revertida.");
  }
}

function runTrainingMutationTransaction(
  client: PrismaClient,
  mutation: (transaction: Prisma.TransactionClient) => Promise<TrainingMutationResult>,
  options?: { isolationLevel: Prisma.TransactionIsolationLevel },
) {
  return client.$transaction(async (transaction) => {
    return requireSavedMutation(await mutation(transaction));
  }, options);
}

function requireSavedMutation(result: TrainingMutationResult): TrainingMutationResult {
  if (result.status !== "saved") throw new TrainingMutationRollback(result);
  return result;
}

async function executePrismaMutation(
  mutation: () => Promise<TrainingMutationResult>,
): Promise<TrainingMutationResult> {
  try {
    return await mutation();
  } catch (error) {
    if (error instanceof TrainingMutationRollback) return error.result;
    const code = readErrorCode(error);
    if (code === "P2002" || code === "P2034") return conflict();
    if (code === "P2039" && readDatabaseErrorCode(error) === "23514") {
      return invalid("A gravação não atende às regras da prescrição atual.");
    }
    throw error;
  }
}

function readErrorCode(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : null;
}

function readDatabaseErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("meta" in error)) return null;
  const meta = error.meta;
  if (typeof meta !== "object" || meta === null || !("driverAdapterError" in meta)) return null;
  const adapterError = meta.driverAdapterError;
  if (typeof adapterError !== "object" || adapterError === null || !("cause" in adapterError))
    return null;
  const cause = adapterError.cause;
  return typeof cause === "object" && cause !== null && "originalCode" in cause
    ? String(cause.originalCode)
    : null;
}

async function findActiveTrainingPlan(
  client: TrainingReadClient,
  environment: TrainingEnvironment,
): Promise<TrainingPlanSnapshot | null> {
  const activation = await client.planActivation.findFirst({
    where: {
      domain: "training",
      logicalEnvironment: environment,
      supersededAt: null,
    },
    orderBy: { activatedAt: "desc" },
    include: { trainingPlan: { include: trainingPlanInclude } },
  });

  if (!activation) {
    return null;
  }

  if (!activation.trainingPlan) {
    throw new TrainingProjectionError(
      "TRAINING_REFERENCE_INVALID",
      "A ativação de treino não referencia uma versão válida.",
    );
  }

  return mapPrismaTrainingPlan(activation.trainingPlan);
}
