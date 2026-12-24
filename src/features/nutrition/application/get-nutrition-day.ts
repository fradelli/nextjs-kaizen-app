import { isNutritionCivilDate, nutritionToday } from "../domain/nutrition-civil-date";
import type { NutritionDay } from "../domain/nutrition-day.types";

export type NutritionDayRepository = Readonly<{
  /** The day of the workspace; throws `NutritionProjectionError` for an invalid reference. */
  findNutritionDay(
    input: Readonly<{ workspaceId: string; civilDate: string; today: string }>,
  ): Promise<NutritionDay>;
}>;

export type NutritionDayDependencies = Readonly<{
  repository: NutritionDayRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
  now?: () => Date;
}>;

/**
 * The diet of the civil date in the server's workspace. A missing or malformed date opens
 * today in America/Sao_Paulo.
 */
export async function getNutritionDay(
  dependencies: NutritionDayDependencies,
  input: Readonly<{ civilDate?: string | null }>,
): Promise<NutritionDay> {
  const today = nutritionToday((dependencies.now ?? (() => new Date()))());
  const civilDate =
    input.civilDate && isNutritionCivilDate(input.civilDate) ? input.civilDate : today;
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.findNutritionDay({ workspaceId, civilDate, today });
}
