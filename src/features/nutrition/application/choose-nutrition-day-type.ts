import { isNutritionCivilDate } from "../domain/nutrition-civil-date";

export type ChooseNutritionDayTypeCommand = Readonly<{
  civilDate: string;
  dayTypeDefinitionId: string;
  /** `null` when the day has no assignment yet. */
  expectedRevision: number | null;
}>;

export type ChooseNutritionDayTypeResult =
  | Readonly<{ status: "saved"; revision: number }>
  | Readonly<{ status: "conflict" }>
  /** The day has recorded meals; its day type no longer changes. */
  | Readonly<{ status: "frozen" }>
  | Readonly<{ status: "not_found" }>
  | Readonly<{ status: "invalid" }>;

export type NutritionDayTypeRepository = Readonly<{
  chooseDayType(
    command: ChooseNutritionDayTypeCommand & Readonly<{ workspaceId: string }>,
  ): Promise<ChooseNutritionDayTypeResult>;
}>;

/** Record the day type the person chose for a date; it is never guessed. */
export async function chooseNutritionDayType(
  dependencies: Readonly<{
    repository: NutritionDayTypeRepository;
    resolveWorkspace: () => Readonly<{ workspaceId: string }>;
  }>,
  command: ChooseNutritionDayTypeCommand,
): Promise<ChooseNutritionDayTypeResult> {
  if (!isNutritionCivilDate(command.civilDate)) return { status: "invalid" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.chooseDayType({ ...command, workspaceId });
}
