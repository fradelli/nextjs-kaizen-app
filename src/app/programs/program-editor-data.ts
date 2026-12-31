import "server-only";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import { getTrainingPlanComposition } from "@/features/training/application/save-training-plan";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { queryCatalog } from "@/features/training/data/query-catalog";
import { type CurrentRun, getCurrentRun } from "@/features/training/data/workout-run-repository";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type { TrainingPlanComposition } from "@/features/training/domain/training-plan-composition.types";
import type { ProgramEditorSnapshot } from "@/features/training/ui/components/program-editor/program-editor.types";
import { getDatabaseClient } from "@/lib/db/client";
import { resolveFixedWorkspace } from "@/lib/security/workspace";

/** The plan as the editor opens it, with the run lock checked on the server. */
export async function loadProgramEditor(planVersionId: string): Promise<{
  snapshot: ProgramEditorSnapshot;
  catalog: CatalogOption[];
  history: readonly TrainingExerciseHistory[];
  /** The workout in progress, when it belongs to this program. */
  run: CurrentRun | null;
} | null> {
  const { workspaceId } = resolveFixedWorkspace();
  const found = await getTrainingPlanComposition(
    {
      repository: new PrismaTrainingPlanCompositionRepository(getDatabaseClient()),
      resolveWorkspace: resolveFixedWorkspace,
    },
    { planVersionId },
  );
  if (!found) return null;
  const exerciseIds = exerciseIdsOf(found.composition);
  const [catalog, history, run] = await Promise.all([
    catalogOf(exerciseIds),
    new PrismaTrainingPlanCatalogRepository(getDatabaseClient()).listTrainingExerciseHistory(
      workspaceId,
      exerciseIds,
    ),
    getCurrentRun(workspaceId),
  ]);
  return {
    snapshot: { ...found, runLocked: run !== null, resumeHref: run?.resumeHref ?? null },
    catalog,
    history,
    run: run?.planId === found.planId ? run : null,
  };
}

function exerciseIdsOf(composition: TrainingPlanComposition): string[] {
  return [...new Set(composition.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)))];
}

async function catalogOf(ids: readonly string[]): Promise<CatalogOption[]> {
  const items: CatalogOption[] = [];
  for (let start = 0; start < ids.length; start += 200) {
    const page = ids.slice(start, start + 200);
    const result = await queryCatalog(getDatabaseClient(), { ids: page, limit: 200 });
    items.push(...result.items);
  }
  return items;
}
