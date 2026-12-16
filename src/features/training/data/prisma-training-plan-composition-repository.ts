import "server-only";

import { createHash, randomUUID } from "node:crypto";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { TrainingPlanCompositionRepository } from "../application/training-repository";
import type {
  SaveTrainingPlanCommand,
  SaveTrainingPlanResult,
  TrainingPlanCompositionSnapshot,
  TrainingPlanExerciseOption,
} from "../application/training-plan-composition.types";
import { compareVersionsFromNewest } from "../application/list-training-plans";
import { readTrainingClock } from "../domain/training-edit-window";
import type { TrainingEnvironment } from "../domain/training-day.types";
import {
  compareTrainingSessionsInPlanOrder,
  deriveImportedTrainingPlanSets,
  placeTrainingPlanBlocks,
  summarizeTrainingPlanSets,
} from "../domain/training-plan-composition.rules";
import type {
  TrainingPlanComposition,
  TrainingPlanExercise,
  TrainingPlanWorkout,
} from "../domain/training-plan-composition.types";
import { parseNormalizedTrainingDose, parseStringArray } from "../domain/training-day.rules";
import { readTrainingSessionNames, trainingSessionName } from "./training-session-names";

type ReadClient = PrismaClient | Prisma.TransactionClient;

type PlanState = Readonly<{
  /** `null` for an imported plan never saved in the app. */
  row: Readonly<{ id: string; revision: number }> | null;
  revision: number;
  currentVersionId: string;
}>;

type ExerciseDefinitionRow = Readonly<{
  id: string;
  exerciseId: string;
  namePt: string;
  loadApplicable: boolean;
  measurementType: string;
  normalizationRule: Prisma.JsonValue;
}>;

/** Plans as the editor creates, edits, and reopens them. */
export class PrismaTrainingPlanCompositionRepository implements TrainingPlanCompositionRepository {
  constructor(private readonly client: PrismaClient) {}

  async findTrainingPlanExerciseOptions(
    exerciseIds: readonly string[],
  ): Promise<readonly TrainingPlanExerciseOption[]> {
    const definitions = await findNewestExerciseDefinitions(this.client, exerciseIds);
    return Object.freeze(
      [...definitions.values()].map((definition) =>
        Object.freeze({
          exerciseId: definition.exerciseId,
          name: definition.namePt,
          loadApplicable: definition.loadApplicable,
        }),
      ),
    );
  }

  async saveTrainingPlan(command: SaveTrainingPlanCommand): Promise<SaveTrainingPlanResult> {
    const signature = signSave(command);
    try {
      return await this.client.$transaction((transaction) =>
        saveInTransaction(transaction, command, signature),
      );
    } catch (error) {
      // Another workspace already uses this new plan ID for a composition.
      if (command.expectedRevision === null && readErrorCode(error) === "P2002")
        return { status: "conflict", currentRevision: 0 };
      throw error;
    }
  }

  async findTrainingPlanComposition(
    input: Readonly<{
      workspaceId: string;
      environment: TrainingEnvironment;
      planVersionId: string;
    }>,
  ): Promise<TrainingPlanCompositionSnapshot | null> {
    const addressed = await this.client.trainingPlanVersion.findUnique({
      where: { id: input.planVersionId },
      select: { planId: true },
    });
    if (!addressed) return null;
    const state = await readPlanState(
      this.client,
      input.workspaceId,
      input.environment,
      addressed.planId,
    );
    if (!state) return null;
    const version = await this.client.trainingPlanVersion.findUniqueOrThrow({
      where: { id: state.currentVersionId },
      include: compositionInclude,
    });
    const name = await this.client.trainingPlanName.findUnique({
      where: { workspaceId_planId: { workspaceId: input.workspaceId, planId: addressed.planId } },
      select: { name: true },
    });
    const sessionNames = await readTrainingSessionNames(this.client, input.workspaceId);
    const active = await findActiveTrainingPlan(this.client, input.environment);
    return Object.freeze({
      planId: addressed.planId,
      planVersionId: state.currentVersionId,
      revision: state.revision,
      active: active?.planId === addressed.planId,
      composition: mapComposition(version, name?.name ?? "", (sessionId, fallback) =>
        trainingSessionName(sessionNames, addressed.planId, sessionId, fallback),
      ),
    });
  }
}

async function saveInTransaction(
  transaction: Prisma.TransactionClient,
  command: SaveTrainingPlanCommand,
  signature: string,
): Promise<SaveTrainingPlanResult> {
  // One save at a time per workspace: the lock orders concurrent saves by their commits.
  await transaction.$queryRaw`SELECT id FROM workspace WHERE id = ${command.workspaceId}::uuid FOR UPDATE`;

  const receipt = await transaction.trainingPlanSaveReceipt.findUnique({
    where: {
      workspaceId_idempotencyKey: {
        workspaceId: command.workspaceId,
        idempotencyKey: command.idempotencyKey,
      },
    },
  });
  if (receipt) {
    if (receipt.signature !== signature) return { status: "key_reused" };
    return {
      status: "saved",
      planId: receipt.planId,
      revision: receipt.revision,
      planVersionId: receipt.trainingPlanVersionId,
    };
  }

  const state = await readPlanState(
    transaction,
    command.workspaceId,
    command.environment,
    command.planId,
  );
  const creating = command.expectedRevision === null;
  if (creating && state) return { status: "conflict", currentRevision: state.revision };
  if (!creating && !state) return { status: "not_found" };
  if (state && state.revision !== command.expectedRevision)
    return { status: "conflict", currentRevision: state.revision };
  const active = await findActiveTrainingPlan(transaction, command.environment);
  if (state && active?.planId === command.planId) return { status: "active_plan" };

  const exerciseIds = command.composition.workouts.flatMap((workout) =>
    workout.exercises.map((exercise) => exercise.exerciseId),
  );
  const definitions = await findNewestExerciseDefinitions(transaction, exerciseIds);
  const revision = (state?.revision ?? 0) + 1;
  const planVersionId = await prepareComposition(transaction, command.planId, state, revision);
  await writeComposition(transaction, planVersionId, command.composition, definitions);

  if (state?.row) {
    await transaction.trainingPlan.update({
      where: { id: state.row.id },
      data: { currentVersionId: planVersionId, revision, updatedAt: new Date() },
    });
  } else {
    await transaction.trainingPlan.create({
      data: {
        // A new plan keeps its UUID; an imported plan gets one on its first save.
        id: creating ? command.planId : randomUUID(),
        workspaceId: command.workspaceId,
        planId: command.planId,
        currentVersionId: planVersionId,
        revision,
      },
    });
  }
  await saveNames(transaction, command);
  await transaction.trainingPlanSaveReceipt.create({
    data: {
      workspaceId: command.workspaceId,
      idempotencyKey: command.idempotencyKey,
      signature,
      planId: command.planId,
      revision,
      trainingPlanVersionId: planVersionId,
    },
  });
  return { status: "saved", planId: command.planId, revision, planVersionId };
}

/**
 * The composition row the save fills. A composition the app wrote and no workout references is
 * emptied and reused, so nothing earlier is stored. Otherwise, and for imported compositions, a
 * new row is created and the earlier one stays for the workouts that reference it.
 */
async function prepareComposition(
  transaction: Prisma.TransactionClient,
  planId: string,
  state: PlanState | null,
  revision: number,
): Promise<string> {
  const current = state
    ? await transaction.trainingPlanVersion.findUniqueOrThrow({
        where: { id: state.currentVersionId },
        select: {
          id: true,
          importBatchId: true,
          sourceCreatedOn: true,
          weeklySchedule: true,
          weeklyScheduleSha256: true,
        },
      })
    : null;
  if (
    current &&
    current.importBatchId === null &&
    !(await isCompositionInUse(transaction, current.id))
  ) {
    await transaction.trainingSetPrescription.deleteMany({
      where: { trainingPlanVersionId: current.id },
    });
    await transaction.trainingExerciseDefinition.deleteMany({
      where: { trainingPlanVersionId: current.id },
    });
    await transaction.trainingSessionDefinition.deleteMany({
      where: { trainingPlanVersionId: current.id },
    });
    return current.id;
  }
  const today = new Date(`${readTrainingClock(new Date()).civilDate}T00:00:00Z`);
  const created = await transaction.trainingPlanVersion.create({
    data: {
      planId,
      version: `revision-${revision}`,
      sourceStatus: "authored",
      sourceCreatedOn: current && current.sourceCreatedOn < today ? current.sourceCreatedOn : today,
      sourceUpdatedOn: today,
      importBatchId: null,
      // The weekly schedule belongs to the plan, not to one composition.
      weeklySchedule: current?.weeklySchedule ?? Prisma.DbNull,
      weeklyScheduleSha256: current?.weeklyScheduleSha256 ?? null,
    },
    select: { id: true },
  });
  return created.id;
}

/** Whether a schedule entry, activity, or recorded exercise references the composition. */
async function isCompositionInUse(
  transaction: Prisma.TransactionClient,
  planVersionId: string,
): Promise<boolean> {
  const [row] = await transaction.$queryRaw<{ used: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM daily_training_assignment WHERE training_plan_version_id = ${planVersionId}::uuid)
        OR EXISTS (SELECT 1 FROM training_day_activity WHERE training_plan_version_id = ${planVersionId}::uuid)
        OR EXISTS (SELECT 1 FROM training_exercise_execution WHERE training_plan_version_id = ${planVersionId}::uuid)
        OR EXISTS (SELECT 1 FROM training_activity_exercise_execution WHERE training_plan_version_id = ${planVersionId}::uuid)
        AS used`;
  return row?.used ?? true;
}

async function writeComposition(
  transaction: Prisma.TransactionClient,
  planVersionId: string,
  composition: TrainingPlanComposition,
  definitions: ReadonlyMap<string, ExerciseDefinitionRow>,
): Promise<void> {
  const sessions: Prisma.TrainingSessionDefinitionCreateManyInput[] = [];
  const exercises: Prisma.TrainingExerciseDefinitionCreateManyInput[] = [];
  const sets: Prisma.TrainingSetPrescriptionCreateManyInput[] = [];
  composition.workouts.forEach((workout, workoutIndex) => {
    const sessionDefinitionId = randomUUID();
    sessions.push(mapSessionInput(workout, workoutIndex, planVersionId, sessionDefinitionId));
    const blocks = placeTrainingPlanBlocks(workout.exercises);
    workout.exercises.forEach((exercise, exerciseIndex) => {
      const definition = definitions.get(exercise.exerciseId);
      if (!definition) throw new Error(`Unknown exercise ${exercise.exerciseId}.`);
      const exercisePrescriptionId = randomUUID();
      exercises.push(
        mapExerciseInput(exercise, exerciseIndex, blocks[exerciseIndex] ?? null, definition, {
          id: exercisePrescriptionId,
          planVersionId,
          sessionDefinitionId,
        }),
      );
      exercise.sets.forEach((set, setIndex) =>
        sets.push({
          trainingPlanVersionId: planVersionId,
          sessionDefinitionId,
          exercisePrescriptionId,
          logicalId: set.id,
          position: setIndex + 1,
          kind: set.kind,
          targetMinimum: set.targetMinimum,
          targetMaximum: set.targetMaximum,
          loadKg: set.loadKg,
          restSeconds: set.restSeconds,
        }),
      );
    });
  });
  if (sessions.length > 0)
    await transaction.trainingSessionDefinition.createMany({ data: sessions });
  if (exercises.length > 0)
    await transaction.trainingExerciseDefinition.createMany({ data: exercises });
  if (sets.length > 0) await transaction.trainingSetPrescription.createMany({ data: sets });
}

function mapSessionInput(
  workout: TrainingPlanWorkout,
  index: number,
  planVersionId: string,
  id: string,
): Prisma.TrainingSessionDefinitionCreateManyInput {
  return {
    id,
    trainingPlanVersionId: planVersionId,
    sessionId: workout.id,
    name: workout.name,
    targetDurationMinutes: workout.targetDurationMinutes,
    shortDurationMinutes: workout.shortDurationMinutes,
    intensity: workout.intensity,
    notes: workout.notes,
    assignmentRole: workout.role,
    compatiblePreparationSessionIds: [...workout.preparationIds],
    ordinal: index + 1,
  };
}

function mapExerciseInput(
  exercise: TrainingPlanExercise,
  index: number,
  placement: Readonly<{ ordinal: number; position: number }> | null,
  definition: ExerciseDefinitionRow,
  keys: Readonly<{ id: string; planVersionId: string; sessionDefinitionId: string }>,
): Prisma.TrainingExerciseDefinitionCreateManyInput {
  const summary = summarizeTrainingPlanSets(exercise.sets);
  const dose = readDoseShape(definition);
  return {
    id: keys.id,
    trainingPlanVersionId: keys.planVersionId,
    sessionDefinitionId: keys.sessionDefinitionId,
    exerciseDefinitionId: definition.id,
    logicalId: exercise.id,
    ordinal: index + 1,
    sets: summary.sets,
    prescribedText: summary.prescribedText,
    restSeconds: summary.restSeconds,
    priority: exercise.priority,
    notes: exercise.notes,
    blockId: placement ? exercise.block!.id : null,
    blockMode: placement ? exercise.block!.mode : null,
    blockOrdinal: placement?.ordinal ?? null,
    blockPosition: placement?.position ?? null,
    normalizedDose: {
      source_text: summary.prescribedText,
      minimum: summary.minimum,
      maximum: summary.maximum,
      unit: dose.unit,
      scope: dose.scope,
      qualifier: null,
    },
  };
}

/** Unit and scope of the exercise's reviewed doses, or the ones its measurement implies. */
function readDoseShape(
  definition: ExerciseDefinitionRow,
): Readonly<{ unit: string; scope: string }> {
  const rule = definition.normalizationRule;
  const prescriptions =
    rule && typeof rule === "object" && !Array.isArray(rule) ? rule.prescriptions : null;
  if (Array.isArray(prescriptions)) {
    for (const entry of prescriptions) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      if (
        entry.qualifier === null &&
        typeof entry.unit === "string" &&
        typeof entry.scope === "string"
      )
        return { unit: entry.unit, scope: entry.scope };
    }
  }
  if (definition.measurementType === "per_side") return { unit: "repetitions", scope: "each_side" };
  return { unit: definition.measurementType, scope: "total" };
}

async function saveNames(
  transaction: Prisma.TransactionClient,
  command: SaveTrainingPlanCommand,
): Promise<void> {
  const key = { workspaceId: command.workspaceId, planId: command.planId };
  await transaction.trainingPlanName.upsert({
    where: { workspaceId_planId: key },
    create: { ...key, name: command.composition.name },
    update: { name: command.composition.name, updatedAt: new Date() },
  });
  // A workout renamed in place keeps that name in sync with the one just saved.
  for (const workout of command.composition.workouts)
    await transaction.trainingSessionName.updateMany({
      where: { ...key, sessionId: workout.id, NOT: { name: workout.name } },
      data: { name: workout.name, updatedAt: new Date() },
    });
}

/**
 * The plan's revision and current composition in the workspace. A plan saved in the app has a
 * row; an imported plan never saved shows its active composition, or its newest one.
 */
async function readPlanState(
  client: ReadClient,
  workspaceId: string,
  environment: TrainingEnvironment,
  planId: string,
): Promise<PlanState | null> {
  const row = await client.trainingPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId } },
    select: { id: true, revision: true, currentVersionId: true },
  });
  if (row) return { row, revision: row.revision, currentVersionId: row.currentVersionId };
  const imported = await client.trainingPlanVersion.findMany({
    where: { planId, importBatchId: { not: null } },
    select: { id: true, version: true },
  });
  if (imported.length === 0) return null;
  const active = await findActiveTrainingPlan(client, environment);
  const current =
    imported.find((version) => version.id === active?.versionId) ??
    [...imported].sort(compareVersionsFromNewest)[0]!;
  return { row: null, revision: 0, currentVersionId: current.id };
}

async function findActiveTrainingPlan(
  client: ReadClient,
  environment: TrainingEnvironment,
): Promise<Readonly<{ versionId: string; planId: string }> | null> {
  const activation = await client.planActivation.findFirst({
    where: { domain: "training", logicalEnvironment: environment, supersededAt: null },
    orderBy: { activatedAt: "desc" },
    select: { trainingPlan: { select: { id: true, planId: true } } },
  });
  const plan = activation?.trainingPlan;
  return plan ? { versionId: plan.id, planId: plan.planId } : null;
}

async function findNewestExerciseDefinitions(
  client: ReadClient,
  exerciseIds: readonly string[],
): Promise<ReadonlyMap<string, ExerciseDefinitionRow>> {
  const unique = [...new Set(exerciseIds)];
  if (unique.length === 0) return new Map();
  const rows = await client.exerciseDefinition.findMany({
    where: { exerciseId: { in: unique } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      exerciseId: true,
      namePt: true,
      loadApplicable: true,
      measurementType: true,
      normalizationRule: true,
    },
  });
  const newest = new Map<string, ExerciseDefinitionRow>();
  for (const row of rows) if (!newest.has(row.exerciseId)) newest.set(row.exerciseId, row);
  return newest;
}

const compositionInclude = {
  trainingSessionDefinition_plan: {
    include: {
      trainingExerciseDefinition_session: {
        orderBy: { ordinal: "asc" },
        include: {
          exercise: { select: { exerciseId: true } },
          setPrescriptions: { orderBy: { position: "asc" } },
        },
      },
    },
  },
} as const satisfies Prisma.TrainingPlanVersionInclude;

type CompositionRow = Prisma.TrainingPlanVersionGetPayload<{ include: typeof compositionInclude }>;

function mapComposition(
  version: CompositionRow,
  name: string,
  workoutName: (sessionId: string, fallback: string) => string,
): TrainingPlanComposition {
  const sessions = [...version.trainingSessionDefinition_plan].sort(
    compareTrainingSessionsInPlanOrder,
  );
  return Object.freeze({
    name,
    workouts: Object.freeze(
      sessions.map((session) =>
        Object.freeze({
          id: session.sessionId,
          role: session.assignmentRole === "main" ? ("main" as const) : ("preparation" as const),
          name: workoutName(session.sessionId, session.name),
          targetDurationMinutes: session.targetDurationMinutes,
          shortDurationMinutes: session.shortDurationMinutes,
          intensity: session.intensity,
          notes: session.notes,
          preparationIds: parseStringArray(
            session.compatiblePreparationSessionIds,
            "Compatible warm-ups",
          ),
          exercises: Object.freeze(session.trainingExerciseDefinition_session.map(mapExercise)),
        }),
      ),
    ),
  });
}

function mapExercise(
  row: CompositionRow["trainingSessionDefinition_plan"][number]["trainingExerciseDefinition_session"][number],
): TrainingPlanExercise {
  const dose = parseNormalizedTrainingDose(row.normalizedDose);
  const sets =
    row.setPrescriptions.length > 0
      ? row.setPrescriptions.map((set) =>
          Object.freeze({
            id: set.logicalId,
            kind: set.kind === "warmup" ? ("warmup" as const) : ("work" as const),
            targetMinimum: set.targetMinimum,
            targetMaximum: set.targetMaximum,
            loadKg: set.loadKg?.toString() ?? null,
            restSeconds: set.restSeconds,
          }),
        )
      : deriveImportedTrainingPlanSets({
          exerciseItemId: row.logicalId,
          sets: row.sets,
          minimum: dose.minimum,
          maximum: dose.maximum,
          restSeconds: row.restSeconds,
        });
  return Object.freeze({
    id: row.logicalId,
    exerciseId: row.exercise.exerciseId,
    priority: row.priority,
    notes: row.notes,
    block:
      row.blockId && (row.blockMode === "single" || row.blockMode === "alternating")
        ? Object.freeze({ id: row.blockId, mode: row.blockMode })
        : null,
    sets: Object.freeze(sets),
  });
}

/** Same plan, revision, and composition give the same signature, whatever the key. */
function signSave(command: SaveTrainingPlanCommand): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        planId: command.planId,
        expectedRevision: command.expectedRevision,
        composition: command.composition,
      }),
    )
    .digest("hex");
}

function readErrorCode(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : null;
}
