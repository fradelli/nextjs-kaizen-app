export type TrainingWorkoutDetailRouteProps = Readonly<{
  params: Promise<{ occurrenceKey: string }>;
  searchParams: Promise<{ date?: string | string[]; start?: string | string[] }>;
}>;
