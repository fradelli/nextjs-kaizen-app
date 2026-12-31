import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { scheduleBrowserDatabaseUrl } from "./schedule-browser-database";

export const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: scheduleBrowserDatabaseUrl() }),
});
export const workspaceId = process.env.SCHEDULE_BROWSER_WORKSPACE!;

/** The civil date of the training pages. */
export const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

const dose = {
  source_text: "8–12",
  minimum: 8,
  maximum: 12,
  unit: "repetitions",
  scope: "total",
  qualifier: null,
};

/**
 * A main program with two workouts long enough to scroll, and a warm-up linked to both. `loads` are
 * the loads of the sets of an exercise, in order.
 */
export async function seedProgram(loads: readonly number[] = [20, 20, 20]) {
  await db.workspace.upsert({
    where: { id: workspaceId },
    create: { id: workspaceId },
    update: {},
  });
  const date = new Date("2026-09-01T00:00:00Z");
  const batch = (sourceKind: string) =>
    db.importBatch.create({
      data: {
        sourceKind,
        sourcePath: `data/browser_${sourceKind}.json`,
        sourceSha256: randomUUID().replaceAll("-", "").repeat(2),
        sourceSchemaVersion: "1.0.0",
        applicationCommit: "1".repeat(40),
        sourceDocument: {},
        startedAt: date,
        finishedAt: date,
        result: "completed",
      },
    });
  const library = await batch("exercise_library");
  const metadata = await batch("execution_metadata");
  const definitions: Awaited<ReturnType<typeof db.exerciseDefinition.create>>[] = [];
  for (let number = 1; number <= 7; number++)
    definitions.push(
      await db.exerciseDefinition.create({
        data: {
          exerciseId: `browser_exercise_${number}`,
          libraryImportBatchId: library.id,
          metadataImportBatchId: metadata.id,
          namePt: `Exercício ${number}`,
          definition: { how_to: ["Execute com controle."], cues: [], risks: null },
          measurementType: "repetitions",
          loadApplicable: true,
          loadUnit: "kg",
          normalizationRule: { prescriptions: [dose] },
        },
      }),
    );
  const planId = randomUUID();
  const version = await db.trainingPlanVersion.create({
    data: {
      workspaceId,
      planId,
      version: "revision-1",
      sourceStatus: "authored",
      sourceCreatedOn: date,
      sourceUpdatedOn: date,
    },
  });
  await db.trainingPlan.create({
    data: { id: randomUUID(), workspaceId, planId, currentVersionId: version.id, revision: 1 },
  });
  await db.trainingPlanName.create({ data: { workspaceId, planId, name: "Programa do teste" } });
  const warmupId = randomUUID();
  const session = async (
    sessionId: string,
    name: string,
    ordinal: number,
    role: "main" | "preparation",
    exercises: typeof definitions,
  ) => {
    const created = await db.trainingSessionDefinition.create({
      data: {
        workspaceId,
        trainingPlanVersionId: version.id,
        sessionId,
        name,
        ordinal,
        targetDurationMinutes: 45,
        assignmentRole: role,
        compatiblePreparationSessionIds: role === "main" ? [warmupId] : [],
      },
    });
    for (const [index, definition] of exercises.entries()) {
      const sets = role === "main" ? loads.length : 1;
      const exercise = await db.trainingExerciseDefinition.create({
        data: {
          workspaceId,
          trainingPlanVersionId: version.id,
          sessionDefinitionId: created.id,
          exerciseDefinitionId: definition.id,
          logicalId: randomUUID(),
          ordinal: index + 1,
          sets,
          prescribedText: `${sets} × 8–12`,
          restSeconds: 60,
          normalizedDose: dose,
        },
      });
      for (let position = 1; position <= sets; position++)
        await db.trainingSetPrescription.create({
          data: {
            workspaceId,
            trainingPlanVersionId: version.id,
            sessionDefinitionId: created.id,
            exercisePrescriptionId: exercise.id,
            logicalId: randomUUID(),
            position,
            kind: "work",
            targetMinimum: 8,
            targetMaximum: 12,
            loadKg: loads[position - 1],
            restSeconds: 60,
          },
        });
    }
    return created;
  };
  const workoutId = randomUUID();
  const otherWorkoutId = randomUUID();
  const warmup = await session(warmupId, "Aquecimento A", 1, "preparation", definitions.slice(6));
  const workout = await session(workoutId, "Treino A", 2, "main", definitions.slice(0, 6));
  const other = await session(otherWorkoutId, "Treino B", 3, "main", definitions.slice(0, 2));
  // The earlier activation makes this program the main one, whatever ran before.
  await db.trainingPlanActivation.updateMany({
    where: { workspaceId, supersededAt: null },
    data: { supersededAt: date },
  });
  await db.trainingPlanActivation.create({
    data: { workspaceId, trainingPlanVersionId: version.id, activatedAt: date },
  });
  const schedule = (definition: { id: string; name: string }) =>
    db.trainingDayActivity.create({
      data: {
        workspaceId,
        civilDate: new Date(`${today()}T00:00:00Z`),
        type: "structured_training",
        source: "manual",
        name: definition.name,
        plannedStartMinute: 600,
        plannedEndMinute: 645,
        trainingPlanVersionId: version.id,
        sessionDefinitionId: definition.id,
        preparationSessionDefinitionId: warmup.id,
      },
    });
  return {
    planId,
    planVersionId: version.id,
    workoutId,
    otherWorkoutId,
    scheduleWorkout: () => schedule(workout),
    scheduleOther: () => schedule(other),
  };
}

export type SeededProgram = Awaited<ReturnType<typeof seedProgram>>;

/** Leaves the program and removes what a test did with its workouts. */
export async function clearWorkouts() {
  await db.workoutRun.deleteMany({ where: { workspaceId } });
  await db.trainingActivitySetExecution.deleteMany({ where: { workspaceId } });
  await db.trainingActivityExerciseExecution.deleteMany({ where: { workspaceId } });
  await db.trainingActivityExecutionInterval.deleteMany({ where: { workspaceId } });
  await db.trainingDayActivity.deleteMany({ where: { workspaceId } });
}
