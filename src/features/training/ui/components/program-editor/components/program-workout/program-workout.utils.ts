import type {
  TrainingActivityDto,
  TrainingDaySessionDto,
} from "@/features/training/application/training-dto";

/** The activity of a workout that nobody started: it has no ID, and the schedule does not have it. */
export function plannedActivity(
  main: TrainingDaySessionDto,
  preparation: TrainingDaySessionDto | null,
): TrainingActivityDto {
  return {
    id: "",
    type: "structured_training",
    source: "manual",
    role: "primary",
    name: main.name,
    sport: null,
    status: "scheduled",
    plannedStartTime: null,
    plannedEndTime: null,
    plannedDurationMinutes: main.targetDurationMinutes,
    actualStartTime: null,
    actualEndTime: null,
    actualDurationMinutes: null,
    startedAt: null,
    completedAt: null,
    accumulatedActiveSeconds: 0,
    currentIntervalStartedAt: null,
    intervals: [],
    intensity: null,
    energy: null,
    comment: null,
    revision: 0,
    hasSession: true,
    structured: { main, preparation },
    preparations: [],
  };
}
