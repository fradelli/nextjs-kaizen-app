import type { TrainingRepository } from "./training-repository";

export type GetPublicTrainingPlanDependencies = Readonly<{
  repository: TrainingRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
}>;
