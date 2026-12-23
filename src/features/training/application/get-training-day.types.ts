import type { TrainingRepository } from "./training-repository";

export type GetTrainingDayDependencies = Readonly<{
  repository: TrainingRepository;
  resolveWorkspace: () =>
    Readonly<{ workspaceId: string }> | PromiseLike<Readonly<{ workspaceId: string }>>;
}>;

export type GetTrainingDayInput = Readonly<{ civilDate: string }>;
