import { projectPlanWorkoutSession } from "@/features/training/application/get-training-plan-workout";
import type {
  PublicTrainingExerciseDto,
  TrainingPlanDetailDto,
  TrainingPlanWorkoutDto,
} from "@/features/training/application/training-dto";

function exercise(
  overrides: Partial<PublicTrainingExerciseDto> &
    Pick<PublicTrainingExerciseDto, "prescriptionId" | "name">,
): PublicTrainingExerciseDto {
  return {
    exerciseId: overrides.prescriptionId,
    ordinal: 1,
    prescribedSets: 3,
    prescribedText: "8-10",
    blockLabel: null,
    block: null,
    restSeconds: null,
    priorityLevel: null,
    notes: null,
    dose: {
      sourceText: "8-10",
      minimum: 8,
      maximum: 10,
      unit: "repetitions",
      scope: "set",
      qualifier: null,
    },
    measurementType: "repetitions",
    loadApplicable: false,
    loadUnit: null,
    instructions: [],
    cues: [],
    risks: null,
    ...overrides,
  };
}

/** A plan in reading order: two main workouts, then two warm-ups. */
export function trainingPlanDetailFixture(
  overrides: Partial<TrainingPlanDetailDto> = {},
): TrainingPlanDetailDto {
  return {
    id: "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11",
    planId: "training_2026_09_v1",
    name: null,
    version: "1.1.0",
    active: true,
    versions: [
      {
        id: "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11",
        version: "1.1.0",
        active: true,
        current: false,
      },
    ],
    activePlan: { id: "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11", name: null },
    sessions: [
      {
        sessionId: "t1",
        name: "Push Workout",
        targetDurationMinutes: 40,
        shortDurationMinutes: null,
        intensity: "moderate",
        notes: "Target duration includes warmup.",
        assignmentRole: "main",
        compatiblePreparationSessionIds: ["pre_t1"],
        exercises: [
          exercise({
            prescriptionId: "t1-dip",
            name: "Parallel bar dip",
            ordinal: 1,
            prescribedSets: 3,
            prescribedText: "10-12_repetitions",
            restSeconds: 120,
            notes: "Approximately 2 repetitions in reserve.",
          }),
          exercise({
            prescriptionId: "t1-decline",
            name: "Decline push-up",
            ordinal: 2,
            prescribedSets: 2,
            prescribedText: "10-12",
            blockLabel: "Bloco 1B",
            block: { mode: "alternating", ordinal: 1, position: 2 },
            restSeconds: 90,
          }),
        ],
      },
      {
        sessionId: "t2",
        name: "Pull Workout",
        targetDurationMinutes: 45,
        shortDurationMinutes: null,
        intensity: null,
        notes: null,
        assignmentRole: "main",
        compatiblePreparationSessionIds: [],
        exercises: [exercise({ prescriptionId: "t2-row", name: "Inverted row" })],
      },
      {
        sessionId: "pre_fv",
        name: "Footvolley Warmup",
        targetDurationMinutes: 10,
        shortDurationMinutes: null,
        intensity: null,
        notes: null,
        assignmentRole: "preparation",
        compatiblePreparationSessionIds: [],
        exercises: [exercise({ prescriptionId: "pre_fv-jog", name: "Light jog" })],
      },
      {
        sessionId: "pre_t1",
        name: "Push Warmup",
        targetDurationMinutes: 8,
        shortDurationMinutes: null,
        intensity: null,
        notes: null,
        assignmentRole: "preparation",
        compatiblePreparationSessionIds: [],
        exercises: [
          exercise({
            prescriptionId: "pre_t1-circles",
            name: "Arm circles",
            prescribedSets: 1,
            prescribedText: "8_each_side",
          }),
        ],
      },
    ],
    ...overrides,
  };
}

/** A workout of the plan fixture as the workout page reads it before it starts. */
export function trainingPlanWorkoutFixture(
  sessionId = "t1",
  plan: TrainingPlanDetailDto = trainingPlanDetailFixture(),
): TrainingPlanWorkoutDto {
  const session = plan.sessions.find((candidate) => candidate.sessionId === sessionId)!;
  const warmup =
    session.assignmentRole === "main"
      ? plan.sessions.find((candidate) =>
          session.compatiblePreparationSessionIds.includes(candidate.sessionId),
        )
      : undefined;
  return {
    plan,
    workout: projectPlanWorkoutSession(session, []),
    warmup: warmup ? projectPlanWorkoutSession(warmup, []) : null,
  };
}
