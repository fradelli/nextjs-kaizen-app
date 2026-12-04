/**
 * Reading order of a plan's workouts: main workouts first, then warm-ups. The plan order is not
 * stored, so each group keeps the session ID order it arrives in.
 */
export function orderTrainingPlanSessionsForReading<
  Session extends Readonly<{ assignmentRole: string }>,
>(sessions: readonly Session[]): readonly Session[] {
  return [
    ...sessions.filter((session) => session.assignmentRole === "main"),
    ...sessions.filter((session) => session.assignmentRole !== "main"),
  ];
}
