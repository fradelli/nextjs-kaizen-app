import "server-only";

import { createHash } from "node:crypto";

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  ChooseNutritionDayTypeCommand,
  ChooseNutritionDayTypeResult,
  NutritionDayTypeRepository,
} from "../application/choose-nutrition-day-type";
import type { NutritionDayRepository } from "../application/get-nutrition-day";
import type {
  NutritionMealRecordRepository,
  RecordNutritionMealCommand,
  RecordNutritionMealResult,
} from "../application/record-nutrition-meal";
import {
  nutritionMealDescription,
  nutritionMealStatus,
  validateNutritionMealItems,
} from "../domain/nutrition-meal-record.rules";
import type {
  MealExecutionStatus,
  NutritionDay,
  NutritionDayMeal,
  NutritionEatenItem,
} from "../domain/nutrition-day.types";
import type { NutritionPlanItem } from "../domain/nutrition-plan-composition.types";
import { NutritionProjectionError } from "../domain/nutrition-projection.error";

const versionInclude = {
  mealDefinition_plan: {
    orderBy: { ordinal: "asc" },
    include: { mealOptionDefinition_meal: { orderBy: { ordinal: "asc" } } },
  },
  nutritionDayTypeDefinition_plan: {
    orderBy: { ordinal: "asc" },
    include: { nutritionDayTypeMeal_dayType: { orderBy: { ordinal: "asc" } } },
  },
} satisfies Prisma.NutritionPlanVersionInclude;

type Version = Prisma.NutritionPlanVersionGetPayload<{ include: typeof versionInclude }>;

/** The diet of a date, read from the plan version of that day and its records. */
export class PrismaNutritionDayRepository
  implements NutritionDayRepository, NutritionDayTypeRepository, NutritionMealRecordRepository
{
  constructor(private readonly client: PrismaClient) {}

  async findNutritionDay(
    input: Readonly<{ workspaceId: string; civilDate: string; today: string }>,
  ): Promise<NutritionDay> {
    const { workspaceId, civilDate, today } = input;
    const date = new Date(`${civilDate}T00:00:00.000Z`);
    const assignment = await this.client.dailyNutritionAssignment.findUnique({
      where: { workspaceId_civilDate: { workspaceId, civilDate: date } },
    });
    const executions = assignment
      ? await this.client.mealExecution.findMany({
          where: { workspaceId, assignmentId: assignment.id },
        })
      : [];
    const activation = await this.client.nutritionPlanActivation.findFirst({
      where: { workspaceId, supersededAt: null },
      select: { nutritionPlanVersionId: true },
    });
    // A day with records keeps the version it was recorded with; otherwise the active plan.
    const frozen = executions.length > 0;
    const versionId = frozen
      ? assignment!.nutritionPlanVersionId
      : (activation?.nutritionPlanVersionId ?? null);
    if (!versionId) return Object.freeze({ status: "no_plan", civilDate, today });

    const version = await this.client.nutritionPlanVersion.findUnique({
      where: { workspaceId_id: { workspaceId, id: versionId } },
      include: versionInclude,
    });
    if (!version) throw new NutritionProjectionError("INVALID_REFERENCE");
    const plan = await this.client.nutritionPlan.findUnique({
      where: { workspaceId_planId: { workspaceId, planId: version.planId } },
      select: { name: true },
    });

    const dayTypes = version.nutritionDayTypeDefinition_plan.map((dayType) =>
      Object.freeze({
        dayTypeDefinitionId: dayType.id,
        dayTypeId: dayType.dayTypeId,
        label: dayType.label,
      }),
    );
    const chosen = assignment ? await this.chosenDayType(assignment, version, frozen) : null;
    return Object.freeze({
      status: "ready",
      civilDate,
      today,
      plan: Object.freeze({
        planId: version.planId,
        planVersionId: version.id,
        name: plan?.name ?? "",
      }),
      dayTypes: Object.freeze(dayTypes),
      dayType: chosen ? dayTypes.find((dayType) => dayType.dayTypeDefinitionId === chosen)! : null,
      assignment: assignment
        ? Object.freeze({ id: assignment.id, revision: assignment.revision, frozen })
        : null,
      meals: chosen ? mapMeals(version, chosen, executions) : Object.freeze([]),
    });
  }

  /** The day type of a date, always in the active plan version. */
  async chooseDayType(
    command: ChooseNutritionDayTypeCommand & Readonly<{ workspaceId: string }>,
  ): Promise<ChooseNutritionDayTypeResult> {
    const { workspaceId, civilDate } = command;
    return this.client.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM workspace WHERE id = ${workspaceId}::uuid FOR UPDATE`;
      const activation = await transaction.nutritionPlanActivation.findFirst({
        where: { workspaceId, supersededAt: null },
        select: { nutritionPlanVersionId: true },
      });
      if (!activation) return { status: "not_found" };
      const dayType = await transaction.nutritionDayTypeDefinition.findFirst({
        where: {
          id: command.dayTypeDefinitionId,
          workspaceId,
          nutritionPlanVersionId: activation.nutritionPlanVersionId,
        },
        select: { id: true },
      });
      if (!dayType) return { status: "not_found" };
      const date = new Date(`${civilDate}T00:00:00.000Z`);
      const assignment = await transaction.dailyNutritionAssignment.findUnique({
        where: { workspaceId_civilDate: { workspaceId, civilDate: date } },
      });
      if (!assignment) {
        if (command.expectedRevision !== null) return { status: "conflict" };
        await transaction.dailyNutritionAssignment.create({
          data: {
            workspaceId,
            civilDate: date,
            nutritionPlanVersionId: activation.nutritionPlanVersionId,
            dayTypeId: dayType.id,
          },
        });
        return { status: "saved", revision: 0 };
      }
      if (assignment.revision !== command.expectedRevision) return { status: "conflict" };
      const recorded = await transaction.mealExecution.count({
        where: { workspaceId, assignmentId: assignment.id },
      });
      if (recorded > 0) return { status: "frozen" };
      const updated = await transaction.dailyNutritionAssignment.update({
        where: { id: assignment.id },
        data: {
          nutritionPlanVersionId: activation.nutritionPlanVersionId,
          dayTypeId: dayType.id,
          revision: { increment: 1 },
        },
      });
      return { status: "saved", revision: updated.revision };
    });
  }

  /**
   * Conclude or reopen a meal in one transaction. The day keeps the plan version the page showed;
   * repeating an operation returns its first result.
   */
  async recordMeal(
    command: RecordNutritionMealCommand & Readonly<{ workspaceId: string }>,
  ): Promise<RecordNutritionMealResult> {
    const { workspaceId } = command;
    const signature = createHash("sha256").update(JSON.stringify(command)).digest("hex");
    return this.client.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM workspace WHERE id = ${workspaceId}::uuid FOR UPDATE`;
      const receipt = await transaction.mealExecutionReceipt.findUnique({
        where: { workspaceId_operationId: { workspaceId, operationId: command.operationId } },
        include: { execution: { select: { status: true } } },
      });
      if (receipt)
        return receipt.signature === signature
          ? { status: "saved", revision: receipt.revision, mealStatus: receipt.execution.status }
          : { status: "key_reused" };

      const date = new Date(`${command.civilDate}T00:00:00.000Z`);
      let assignment = await transaction.dailyNutritionAssignment.findUnique({
        where: { workspaceId_civilDate: { workspaceId, civilDate: date } },
      });
      if (!assignment) return { status: "not_found" };
      const recorded = await transaction.mealExecution.count({
        where: { workspaceId, assignmentId: assignment.id },
      });
      if (recorded > 0) {
        if (assignment.nutritionPlanVersionId !== command.planVersionId)
          return { status: "conflict" };
      } else {
        // A day without records follows the active plan, as the page shows it.
        const activation = await transaction.nutritionPlanActivation.findFirst({
          where: { workspaceId, supersededAt: null },
          select: { nutritionPlanVersionId: true },
        });
        if (activation?.nutritionPlanVersionId !== command.planVersionId)
          return { status: "conflict" };
        if (assignment.nutritionPlanVersionId !== command.planVersionId) {
          const earlier = await transaction.nutritionDayTypeDefinition.findUnique({
            where: { id: assignment.dayTypeId },
            select: { dayTypeId: true },
          });
          const current = await transaction.nutritionDayTypeDefinition.findFirst({
            where: {
              workspaceId,
              nutritionPlanVersionId: command.planVersionId,
              dayTypeId: earlier?.dayTypeId ?? "",
            },
            select: { id: true },
          });
          if (!current) return { status: "conflict" };
          assignment = await transaction.dailyNutritionAssignment.update({
            where: { id: assignment.id },
            data: {
              nutritionPlanVersionId: command.planVersionId,
              dayTypeId: current.id,
              revision: { increment: 1 },
            },
          });
        }
      }

      const meal = await transaction.mealDefinition.findFirst({
        where: {
          workspaceId,
          nutritionPlanVersionId: command.planVersionId,
          id: command.mealDefinitionId,
        },
        include: { mealOptionDefinition_meal: true },
      });
      const inDayType = await transaction.nutritionDayTypeMeal.findFirst({
        where: {
          nutritionPlanVersionId: command.planVersionId,
          dayTypeId: assignment.dayTypeId,
          mealId: command.mealDefinitionId,
        },
        select: { mealId: true },
      });
      if (!meal || !inDayType) return { status: "not_found" };
      const execution = await transaction.mealExecution.findUnique({
        where: {
          workspaceId_assignmentId_mealDefinitionId: {
            workspaceId,
            assignmentId: assignment.id,
            mealDefinitionId: meal.id,
          },
        },
      });
      if ((execution?.revision ?? null) !== command.expectedRevision) return { status: "conflict" };
      // Only one option is concluded per meal: another must reopen the meal first.
      if (command.action === "conclude" && execution && execution.status !== "pending")
        return { status: "conflict" };

      let saved: Readonly<{ id: string; revision: number; status: MealExecutionStatus }>;
      if (command.action === "reopen") {
        if (!execution) return { status: "not_found" };
        saved = await transaction.mealExecution.update({
          where: { id: execution.id },
          data: {
            status: "pending",
            optionDefinitionId: null,
            alternativeDescription: null,
            revision: { increment: 1 },
          },
          select: { id: true, revision: true, status: true },
        });
      } else {
        const option = meal.mealOptionDefinition_meal.find(
          (entry) => entry.id === command.optionDefinitionId,
        );
        if (!option) return { status: "not_found" };
        const source = option.referenceOptionId
          ? await transaction.mealOptionDefinition.findFirst({
              where: {
                workspaceId,
                nutritionPlanVersionId: command.planVersionId,
                id: option.referenceOptionId,
              },
              select: { items: true },
            })
          : option;
        if (!source || source.items === null) return { status: "invalid" };
        const plan = readPlanItems(source.items);
        if (!validateNutritionMealItems(plan, command.items)) return { status: "invalid" };
        const status = nutritionMealStatus(plan, command.items);
        const data = {
          status,
          optionDefinitionId: status === "followed_plan" ? option.id : null,
          alternativeDescription:
            status === "followed_different" ? nutritionMealDescription(command.items) : null,
          chosenOptionDefinitionId: option.id,
          items: command.items.map((item) => ({ ...item })) as Prisma.InputJsonValue,
          comment: command.comment,
        };
        saved = execution
          ? await transaction.mealExecution.update({
              where: { id: execution.id },
              data: { ...data, revision: { increment: 1 } },
              select: { id: true, revision: true, status: true },
            })
          : await transaction.mealExecution.create({
              data: {
                ...data,
                workspaceId,
                assignmentId: assignment.id,
                nutritionPlanVersionId: command.planVersionId,
                mealDefinitionId: meal.id,
              },
              select: { id: true, revision: true, status: true },
            });
      }
      await transaction.mealExecutionReceipt.create({
        data: {
          workspaceId,
          operationId: command.operationId,
          signature,
          mealExecutionId: saved.id,
          revision: saved.revision,
        },
      });
      return { status: "saved", revision: saved.revision, mealStatus: saved.status };
    });
  }

  /**
   * The day type definition of the day in the version shown. A day without records whose
   * assignment points to an earlier version keeps its choice when the active version has a day
   * type with the same ID; otherwise the person chooses again.
   */
  private async chosenDayType(
    assignment: Readonly<{
      nutritionPlanVersionId: string;
      dayTypeId: string;
      workspaceId: string;
    }>,
    version: Version,
    frozen: boolean,
  ): Promise<string | null> {
    if (assignment.nutritionPlanVersionId === version.id || frozen) {
      const found = version.nutritionDayTypeDefinition_plan.find(
        (dayType) => dayType.id === assignment.dayTypeId,
      );
      if (!found) throw new NutritionProjectionError("INVALID_REFERENCE");
      return found.id;
    }
    const earlier = await this.client.nutritionDayTypeDefinition.findUnique({
      where: { id: assignment.dayTypeId },
      select: { dayTypeId: true, workspaceId: true },
    });
    if (!earlier || earlier.workspaceId !== assignment.workspaceId)
      throw new NutritionProjectionError("INVALID_REFERENCE");
    return (
      version.nutritionDayTypeDefinition_plan.find(
        (dayType) => dayType.dayTypeId === earlier.dayTypeId,
      )?.id ?? null
    );
  }
}

type ExecutionRow = Readonly<{
  id: string;
  mealDefinitionId: string;
  status: MealExecutionStatus;
  optionDefinitionId: string | null;
  alternativeDescription: string | null;
  comment: string | null;
  revision: number;
}> & { items?: Prisma.JsonValue | null; chosenOptionDefinitionId?: string | null };

function mapMeals(
  version: Version,
  dayTypeDefinitionId: string,
  executions: readonly ExecutionRow[],
): readonly NutritionDayMeal[] {
  const dayType = version.nutritionDayTypeDefinition_plan.find(
    (entry) => entry.id === dayTypeDefinitionId,
  )!;
  const meals = new Map(version.mealDefinition_plan.map((meal) => [meal.id, meal]));
  const options = new Map(
    version.mealDefinition_plan.flatMap((meal) =>
      meal.mealOptionDefinition_meal.map((option) => [option.id, option] as const),
    ),
  );
  const byMeal = new Map(executions.map((execution) => [execution.mealDefinitionId, execution]));
  for (const execution of executions)
    if (
      !dayType.nutritionDayTypeMeal_dayType.some(
        (entry) => entry.mealId === execution.mealDefinitionId,
      )
    )
      throw new NutritionProjectionError("INVALID_REFERENCE");

  // The day type lists its meals; they show in the plan's meal order.
  const mealIds = new Set(dayType.nutritionDayTypeMeal_dayType.map((entry) => entry.mealId));
  return Object.freeze(
    version.mealDefinition_plan
      .filter((meal) => mealIds.has(meal.id))
      .map((meal) => {
        if (!meals.has(meal.id)) throw new NutritionProjectionError("INVALID_REFERENCE");
        const execution = byMeal.get(meal.id) ?? null;
        return Object.freeze({
          mealDefinitionId: meal.id,
          mealId: meal.mealId,
          label: meal.label,
          defaultTime: meal.defaultTime ? meal.defaultTime.toISOString().slice(11, 16) : null,
          required: meal.required,
          note: meal.useWhen,
          options: Object.freeze(
            meal.mealOptionDefinition_meal.map((option) => {
              const source = option.referenceOptionId
                ? options.get(option.referenceOptionId)
                : option;
              if (!source || source.items === null)
                throw new NutritionProjectionError("INVALID_REFERENCE");
              return Object.freeze({
                optionDefinitionId: option.id,
                optionId: option.optionId,
                label: option.label,
                note: option.useWhen,
                items: readPlanItems(source.items),
              });
            }),
          ),
          execution: execution
            ? Object.freeze({
                id: execution.id,
                status: execution.status,
                optionDefinitionId: execution.optionDefinitionId,
                chosenOptionDefinitionId:
                  execution.chosenOptionDefinitionId ?? execution.optionDefinitionId,
                items: readEatenItems(execution.items ?? null),
                alternativeDescription: execution.alternativeDescription,
                comment: execution.comment,
                revision: execution.revision,
              })
            : null,
        });
      }),
  );
}

/** Food, quantity, and unit as stored; text is kept exactly, never converted. */
function readPlanItems(value: Prisma.JsonValue): readonly NutritionPlanItem[] {
  if (!Array.isArray(value)) throw new NutritionProjectionError("INVALID_REFERENCE");
  return Object.freeze(
    value.map((entry) => {
      if (
        !entry ||
        typeof entry !== "object" ||
        Array.isArray(entry) ||
        typeof entry.food !== "string"
      )
        throw new NutritionProjectionError("INVALID_REFERENCE");
      return Object.freeze({
        food: entry.food,
        quantity: text(entry.quantity),
        unit: text(entry.unit),
      });
    }),
  );
}

function readEatenItems(value: Prisma.JsonValue | null): readonly NutritionEatenItem[] | null {
  if (value === null) return null;
  if (!Array.isArray(value)) throw new NutritionProjectionError("INVALID_REFERENCE");
  return Object.freeze(
    value.map((entry) => {
      if (
        !entry ||
        typeof entry !== "object" ||
        Array.isArray(entry) ||
        typeof entry.food !== "string"
      )
        throw new NutritionProjectionError("INVALID_REFERENCE");
      return Object.freeze({
        food: entry.food,
        quantity: text(entry.quantity),
        unit: text(entry.unit),
        eaten: entry.eaten === true,
        extra: entry.extra === true,
      });
    }),
  );
}

/** A stored quantity may be a number in imported JSON; it shows as written. */
function text(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return null;
}
