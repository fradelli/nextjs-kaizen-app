/** What the name belongs to, sent with it: the plan version, and the workout when naming one. */
export type TrainingNameTarget = Readonly<{ planVersionId: string; sessionId?: string }>;
