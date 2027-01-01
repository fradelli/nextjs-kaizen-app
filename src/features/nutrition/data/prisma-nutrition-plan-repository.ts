import "server-only";

import { createHash, randomUUID } from "node:crypto";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { readPlanPositions, savePlanPositions } from "@/lib/db/plan-positions";
import type {
  ActivateNutritionPlanResult,
  DeleteNutritionPlanResult,
  NutritionPlanCompositionSnapshot,
  NutritionPlanListItem,
  NutritionPlanRepository,
  OrderNutritionPlansInput,
  SaveNutritionPlanCommand,
  SaveNutritionPlanResult,
} from "../application/nutrition-plan.types";
import {
  meetsNutritionPlanActivationMinimum,
  validateNutritionPlanMealNames,
} from "../domain/nutrition-plan-composition.rules";
import type {
  NutritionPlanComposition,
  NutritionPlanItem,
  NutritionPlanMeal,
  NutritionPlanOption,
} from "../domain/nutrition-plan-composition.types";

type ReadClient = PrismaClient | Prisma.TransactionClient;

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

type VersionWithContent = Prisma.NutritionPlanVersionGetPayload<{ include: typeof versionInclude }>;

/** Nutrition plans as the app creates, edits, reopens, and activates them. */
export class PrismaNutritionPlanRepository implements NutritionPlanRepository {
  constructor(private readonly client: PrismaClient) {}

  async saveNutritionPlan(command: SaveNutritionPlanCommand): Promise<SaveNutritionPlanResult> {
    const signature = signSave(command);
    return this.client.$transaction((transaction) =>
      saveInTransaction(transaction, command, signature),
    );
  }

  async listNutritionPlans(workspaceId: string): Promise<readonly NutritionPlanListItem[]> {
    // A deleted plan leaves the list; its versions stay for the meals recorded with them.
    const plans = await this.client.nutritionPlan.findMany({
      where: { workspaceId, deletedAt: null },
      include: { currentVersion: { include: versionInclude } },
    });
    const active = await findActiveVersion(this.client, workspaceId);
    const positions = await readPlanPositions(this.client, { workspaceId, domain: "nutrition" });
    return Object.freeze(
      plans.map((plan) => {
        const composition = mapComposition(plan.currentVersion, plan.name ?? "");
        return Object.freeze({
          planId: plan.planId,
          planVersionId: plan.currentVersionId,
          name: plan.name ?? "",
          active: active?.planId === plan.planId,
          imported: plan.currentVersion.importBatchId !== null,
          dayTypeCount: composition.dayTypes.length,
          mealCount: composition.meals.length,
          activatable: meetsNutritionPlanActivationMinimum(composition),
          createdAt: plan.createdAt.getTime(),
          position: positions.get(plan.planId),
        });
      }),
    );
  }

  async findNutritionPlanComposition(
    input: Readonly<{ workspaceId: string; planVersionId: string }>,
  ): Promise<NutritionPlanCompositionSnapshot | null> {
    const { workspaceId } = input;
    const addressed = await this.client.nutritionPlanVersion.findUnique({
      where: { workspaceId_id: { workspaceId, id: input.planVersionId } },
      select: { planId: true },
    });
    if (!addressed) return null;
    const plan = await this.client.nutritionPlan.findUnique({
      where: { workspaceId_planId: { workspaceId, planId: addressed.planId } },
    });
    if (!plan || plan.deletedAt) return null;
    const version = await this.client.nutritionPlanVersion.findUniqueOrThrow({
      where: { workspaceId_id: { workspaceId, id: plan.currentVersionId } },
      include: versionInclude,
    });
    const active = await findActiveVersion(this.client, workspaceId);
    return Object.freeze({
      planId: plan.planId,
      planVersionId: version.id,
      revision: plan.revision,
      active: active?.planId === plan.planId,
      imported: version.importBatchId !== null,
      composition: mapComposition(version, plan.name ?? ""),
    });
  }

  async activateNutritionPlan(
    input: Readonly<{ workspaceId: string; planVersionId: string }>,
  ): Promise<ActivateNutritionPlanResult> {
    return this.client.$transaction((transaction) => activateInTransaction(transaction, input));
  }

  async orderNutritionPlans(
    input: OrderNutritionPlansInput & Readonly<{ workspaceId: string }>,
  ): Promise<ActivateNutritionPlanResult> {
    const { workspaceId, planIds, activate } = input;
    return this.client.$transaction(async (transaction) => {
      await lockWorkspace(transaction, workspaceId);
      if (activate) {
        const result = await activateInTransaction(transaction, {
          workspaceId,
          planVersionId: activate,
        });
        if (result.status !== "saved" && result.status !== "unchanged") return result;
      }
      const owned = await transaction.nutritionPlan.findMany({
        where: { workspaceId, planId: { in: [...planIds] } },
        select: { planId: true },
      });
      const known = new Set(owned.map((plan) => plan.planId));
      await savePlanPositions(
        transaction,
        { workspaceId, domain: "nutrition" },
        planIds.filter((planId) => known.has(planId)),
      );
      return { status: "saved" };
    });
  }

  /**
   * Hide the plan and keep every row: recorded meals keep reading its versions. The workspace lock
   * orders deletion and activation, so the active plan is never deleted, even when both happen at
   * once.
   */
  async deleteNutritionPlan(
    input: Readonly<{ workspaceId: string; planVersionId: string }>,
  ): Promise<DeleteNutritionPlanResult> {
    return this.client.$transaction(async (transaction) => {
      await lockWorkspace(transaction, input.workspaceId);
      const version = await transaction.nutritionPlanVersion.findUnique({
        where: { workspaceId_id: { workspaceId: input.workspaceId, id: input.planVersionId } },
        select: { planId: true },
      });
      if (!version) return { status: "not_found" };
      const plan = await transaction.nutritionPlan.findUnique({
        where: { workspaceId_planId: { workspaceId: input.workspaceId, planId: version.planId } },
        select: { id: true, deletedAt: true },
      });
      if (!plan || plan.deletedAt) return { status: "not_found" };
      const active = await findActiveVersion(transaction, input.workspaceId);
      if (active?.planId === version.planId) return { status: "active_plan" };
      const now = new Date();
      await transaction.nutritionPlan.update({
        where: { id: plan.id },
        data: { deletedAt: now, updatedAt: now },
      });
      return { status: "saved" };
    });
  }
}

async function activateInTransaction(
  transaction: Prisma.TransactionClient,
  input: Readonly<{ workspaceId: string; planVersionId: string }>,
): Promise<ActivateNutritionPlanResult> {
  await lockWorkspace(transaction, input.workspaceId);
  const version = await transaction.nutritionPlanVersion.findUnique({
    where: { workspaceId_id: { workspaceId: input.workspaceId, id: input.planVersionId } },
    select: { id: true, planId: true },
  });
  if (!version || (await isNutritionPlanDeleted(transaction, input.workspaceId, version.planId)))
    return { status: "not_found" };
  const content = await transaction.nutritionPlanVersion.findUniqueOrThrow({
    where: { workspaceId_id: { workspaceId: input.workspaceId, id: version.id } },
    include: versionInclude,
  });
  if (!meetsNutritionPlanActivationMinimum(mapComposition(content, "")))
    return { status: "incomplete" };
  const changed = await activateVersion(transaction, input.workspaceId, version.id, new Date());
  if (!changed) return { status: "unchanged" };
  // A plan never edited in the app shows the version activated last, as the import does.
  await transaction.nutritionPlan.updateMany({
    where: { workspaceId: input.workspaceId, planId: version.planId, revision: 0 },
    data: { currentVersionId: version.id, updatedAt: new Date() },
  });
  return { status: "saved" };
}

async function saveInTransaction(
  transaction: Prisma.TransactionClient,
  command: SaveNutritionPlanCommand,
  signature: string,
): Promise<SaveNutritionPlanResult> {
  // One save at a time per workspace: the lock orders concurrent saves by their commits.
  await lockWorkspace(transaction, command.workspaceId);
  const receipt = await transaction.nutritionPlanSaveReceipt.findUnique({
    where: {
      workspaceId_idempotencyKey: {
        workspaceId: command.workspaceId,
        idempotencyKey: command.idempotencyKey,
      },
    },
  });
  if (receipt) {
    if (receipt.signature !== signature) return { status: "key_reused" };
    return {
      status: "saved",
      planId: receipt.planId,
      revision: receipt.revision,
      planVersionId: receipt.nutritionPlanVersionId,
    };
  }

  const plan = await transaction.nutritionPlan.findUnique({
    where: { workspaceId_planId: { workspaceId: command.workspaceId, planId: command.planId } },
  });
  const creating = command.expectedRevision === null;
  if (creating && plan) return { status: "conflict", currentRevision: plan.revision };
  // A deleted plan is not saved again; its address no longer opens.
  if (!creating && (!plan || plan.deletedAt)) return { status: "not_found" };
  if (plan && plan.revision !== command.expectedRevision)
    return { status: "conflict", currentRevision: plan.revision };

  // Plan content is immutable: every save writes a new version, so a recorded meal keeps
  // what was planned for it.
  const revision = (plan?.revision ?? 0) + 1;
  const now = new Date();
  const previous = plan
    ? await transaction.nutritionPlanVersion.findUniqueOrThrow({
        where: { workspaceId_id: { workspaceId: command.workspaceId, id: plan.currentVersionId } },
        include: versionInclude,
      })
    : null;
  const storedLabels = new Map(
    previous?.mealDefinition_plan.map((meal) => [meal.mealId, meal.label]),
  );
  const issues = validateNutritionPlanMealNames(command.composition, storedLabels);
  if (issues.length > 0) return { status: "invalid", issues };
  const active = await findActiveVersion(transaction, command.workspaceId);
  const isActive = plan !== null && active?.planId === command.planId;
  if (isActive && !meetsNutritionPlanActivationMinimum(command.composition))
    return { status: "incomplete_active" };
  const planVersionId = await writeVersion(transaction, command, revision, now, previous);
  if (plan) {
    await transaction.nutritionPlan.update({
      where: { id: plan.id },
      data: {
        name: command.composition.name,
        currentVersionId: planVersionId,
        revision,
        updatedAt: now,
      },
    });
    // The active plan stays active: its new version replaces the earlier one.
    if (isActive) await activateVersion(transaction, command.workspaceId, planVersionId, now);
  } else {
    await transaction.nutritionPlan.create({
      data: {
        workspaceId: command.workspaceId,
        planId: command.planId,
        name: command.composition.name,
        currentVersionId: planVersionId,
        revision,
      },
    });
  }
  await transaction.nutritionPlanSaveReceipt.create({
    data: {
      workspaceId: command.workspaceId,
      idempotencyKey: command.idempotencyKey,
      signature,
      planId: command.planId,
      revision,
      nutritionPlanVersionId: planVersionId,
    },
  });
  return { status: "saved", planId: command.planId, revision, planVersionId };
}

/**
 * Write the saved plan as a new version. What the editor does not show is carried over, on the
 * server, from the current version for each day type, meal, option, and item that still exists:
 * plan policy and modules, module limits, energy band, timing rules, follow-up rules, unknowns,
 * option references, and item extras. Approval and professional status are never carried: the
 * new version is written by the person.
 */
async function writeVersion(
  transaction: Prisma.TransactionClient,
  command: SaveNutritionPlanCommand,
  revision: number,
  now: Date,
  previous: VersionWithContent | null,
): Promise<string> {
  const { workspaceId, composition } = command;
  const today = civilToday(now);
  const json = (value: Prisma.JsonValue | null | undefined) =>
    value === null || value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);
  const version = await transaction.nutritionPlanVersion.create({
    data: {
      workspaceId,
      planId: command.planId,
      version: `revision-${revision}`,
      lifecycleStatus: "authored",
      professionalStatus: null,
      approval: Prisma.DbNull,
      sourceCreatedOn:
        previous && previous.sourceCreatedOn < today ? previous.sourceCreatedOn : today,
      sourceUpdatedOn: today,
      effectiveFrom: today,
      // An end date already past cannot follow a version that starts today.
      effectiveUntil:
        previous?.effectiveUntil && previous.effectiveUntil >= today
          ? previous.effectiveUntil
          : null,
      timezone: "America/Sao_Paulo",
      importBatchId: null,
      usePolicy: json(previous?.usePolicy),
      carbohydrateModules: json(previous?.carbohydrateModules),
      foodPreferences: json(previous?.foodPreferences),
      unknowns: json(previous?.unknowns),
    },
    select: { id: true },
  });
  const nutritionPlanVersionId = version.id;
  const previousMeals = new Map(previous?.mealDefinition_plan.map((meal) => [meal.mealId, meal]));
  const meals = new Map<string, string>();
  const options = new OptionPlacement(composition.meals, previous);
  for (const [index, meal] of composition.meals.entries()) {
    const id = randomUUID();
    meals.set(meal.id, id);
    const before = previousMeals.get(meal.id);
    await transaction.mealDefinition.create({
      data: {
        id,
        workspaceId,
        nutritionPlanVersionId,
        mealId: meal.id,
        ordinal: index + 1,
        label: meal.label,
        defaultTime: meal.defaultTime ? new Date(`1970-01-01T${meal.defaultTime}:00.000Z`) : null,
        required: meal.required,
        useWhen: meal.note,
        timingRules: (before?.timingRules ?? []) as Prisma.InputJsonValue,
      },
    });
    options.place(meal, { workspaceId, nutritionPlanVersionId, mealDefinitionId: id });
  }
  // One statement, so an option may reuse the items of an option of any meal.
  if (options.rows.length > 0)
    await transaction.mealOptionDefinition.createMany({ data: options.rows });
  const previousDayTypes = new Map(
    previous?.nutritionDayTypeDefinition_plan.map((dayType) => [dayType.dayTypeId, dayType]),
  );
  for (const [index, dayType] of composition.dayTypes.entries()) {
    const id = randomUUID();
    const before = previousDayTypes.get(dayType.id);
    const ranged = dayType.minimumKcal !== null && dayType.maximumKcal !== null;
    // An unchanged range keeps its band and status; a range typed in the app is authored.
    const sameRange =
      ranged &&
      before?.energyBandId != null &&
      before.minimumKcal === dayType.minimumKcal &&
      before.maximumKcal === dayType.maximumKcal;
    await transaction.nutritionDayTypeDefinition.create({
      data: {
        id,
        workspaceId,
        nutritionPlanVersionId,
        dayTypeId: dayType.id,
        ordinal: index + 1,
        label: dayType.label,
        energyBandId: sameRange ? before!.energyBandId : ranged ? dayType.id : null,
        minimumKcal: ranged ? dayType.minimumKcal : null,
        maximumKcal: ranged ? dayType.maximumKcal : null,
        energyBandStatus: sameRange ? before!.energyBandStatus : ranged ? "authored" : null,
        minimumModules: before?.minimumModules ?? null,
        maximumModules: before?.maximumModules ?? null,
        mealRule: dayType.note,
      },
    });
    if (dayType.mealIds.length > 0)
      await transaction.nutritionDayTypeMeal.createMany({
        data: dayType.mealIds.map((mealId, mealIndex) => ({
          workspaceId,
          nutritionPlanVersionId,
          dayTypeId: id,
          mealId: meals.get(mealId)!,
          ordinal: mealIndex + 1,
        })),
      });
  }
  return nutritionPlanVersionId;
}

type PreviousMeal = VersionWithContent["mealDefinition_plan"][number];
type PreviousOption = PreviousMeal["mealOptionDefinition_meal"][number];

/**
 * The option rows of a new version. An option that reused another option's items (in any
 * meal) keeps the reference while its items still match that option's; otherwise it stores its
 * own items, with the extras of the items it showed.
 */
class OptionPlacement {
  readonly rows: Prisma.MealOptionDefinitionCreateManyInput[] = [];
  private readonly ids = new Map<string, string>();
  private readonly submitted = new Map<string, NutritionPlanOption>();
  private readonly previousByKey = new Map<string, PreviousOption>();
  private readonly previousKeys = new Map<string, string>();

  constructor(meals: readonly NutritionPlanMeal[], previous: VersionWithContent | null) {
    for (const meal of meals)
      for (const option of meal.options) {
        this.ids.set(key(meal.id, option.id), randomUUID());
        this.submitted.set(key(meal.id, option.id), option);
      }
    for (const meal of previous?.mealDefinition_plan ?? [])
      for (const option of meal.mealOptionDefinition_meal) {
        this.previousByKey.set(key(meal.mealId, option.optionId), option);
        this.previousKeys.set(option.id, key(meal.mealId, option.optionId));
      }
  }

  place(
    meal: NutritionPlanMeal,
    owner: Readonly<{
      workspaceId: string;
      nutritionPlanVersionId: string;
      mealDefinitionId: string;
    }>,
  ): void {
    meal.options.forEach((option, index) => {
      const own = key(meal.id, option.id);
      const previousOption = this.previousByKey.get(own);
      const targetKey = previousOption?.referenceOptionId
        ? this.previousKeys.get(previousOption.referenceOptionId)
        : undefined;
      const referenced = targetKey ? this.previousByKey.get(targetKey) : undefined;
      const target = targetKey ? this.submitted.get(targetKey) : undefined;
      const keepReference =
        targetKey !== undefined &&
        target !== undefined &&
        targetKey !== own &&
        !referenced?.referenceOptionId &&
        sameItems(target.items, option.items);
      this.rows.push({
        ...owner,
        id: this.ids.get(own)!,
        optionId: option.id,
        ordinal: index + 1,
        label: option.label,
        useWhen: option.note,
        followUpRule: previousOption?.followUpRule ?? null,
        unknowns:
          previousOption?.unknowns == null
            ? Prisma.DbNull
            : (previousOption.unknowns as Prisma.InputJsonValue),
        referenceOptionId: keepReference ? this.ids.get(targetKey)! : null,
        items: keepReference
          ? Prisma.DbNull
          : carryItemExtras(option.items, referenced?.items ?? previousOption?.items ?? null),
      });
    });
  }
}

function key(mealId: string, optionId: string): string {
  return `${mealId}\u0000${optionId}`;
}

/**
 * The submitted items with the fields the editor does not show (alternatives, optional,
 * quantity basis, and any other) copied from the earlier item with the same food. An item whose
 * food changed or is new gets no extras, so they never move to another food.
 */
function carryItemExtras(
  items: readonly NutritionPlanItem[],
  previous: Prisma.JsonValue | null,
): Prisma.InputJsonValue {
  const pool = (Array.isArray(previous) ? previous : []).filter(
    (entry): entry is Prisma.JsonObject =>
      !!entry && typeof entry === "object" && !Array.isArray(entry),
  );
  const used = new Set<number>();
  return items.map((item) => {
    const index = pool.findIndex(
      (entry, position) => !used.has(position) && entry.food === item.food,
    );
    if (index < 0) return { ...item };
    used.add(index);
    const extras = Object.fromEntries(
      Object.entries(pool[index]!).filter(([key]) => !["food", "quantity", "unit"].includes(key)),
    );
    return { ...extras, ...item };
  });
}

function sameItems(left: readonly NutritionPlanItem[], right: readonly NutritionPlanItem[]) {
  return (
    left.length === right.length &&
    left.every(
      (item, index) =>
        item.food === right[index]!.food &&
        item.quantity === right[index]!.quantity &&
        item.unit === right[index]!.unit,
    )
  );
}

/** Close the current activation and open one for the version; `false` when it is already active. */
async function activateVersion(
  transaction: Prisma.TransactionClient,
  workspaceId: string,
  nutritionPlanVersionId: string,
  now: Date,
): Promise<boolean> {
  const current = await transaction.nutritionPlanActivation.findFirst({
    where: { workspaceId, supersededAt: null },
  });
  if (current?.nutritionPlanVersionId === nutritionPlanVersionId) return false;
  if (current)
    await transaction.nutritionPlanActivation.update({
      where: { id: current.id },
      data: { supersededAt: now },
    });
  await transaction.nutritionPlanActivation.create({
    data: { workspaceId, nutritionPlanVersionId, activatedAt: now },
  });
  return true;
}

async function findActiveVersion(client: ReadClient, workspaceId: string) {
  const activation = await client.nutritionPlanActivation.findFirst({
    where: { workspaceId, supersededAt: null },
    select: { version: { select: { id: true, planId: true } } },
  });
  return activation?.version ?? null;
}

async function isNutritionPlanDeleted(
  client: ReadClient,
  workspaceId: string,
  planId: string,
): Promise<boolean> {
  const plan = await client.nutritionPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId } },
    select: { deletedAt: true },
  });
  return plan?.deletedAt != null;
}

async function lockWorkspace(transaction: Prisma.TransactionClient, workspaceId: string) {
  await transaction.$queryRaw`SELECT id FROM workspace WHERE id = ${workspaceId}::uuid FOR UPDATE`;
}

function mapComposition(version: VersionWithContent, name: string): NutritionPlanComposition {
  const mealIds = new Map(version.mealDefinition_plan.map((meal) => [meal.id, meal.mealId]));
  const options = new Map(
    version.mealDefinition_plan.flatMap((meal) =>
      meal.mealOptionDefinition_meal.map((option) => [option.id, option] as const),
    ),
  );
  return Object.freeze({
    name,
    meals: Object.freeze(
      version.mealDefinition_plan.map((meal) => {
        return Object.freeze({
          id: meal.mealId,
          label: meal.label,
          defaultTime: meal.defaultTime ? meal.defaultTime.toISOString().slice(11, 16) : null,
          required: meal.required,
          note: meal.useWhen,
          options: Object.freeze(
            meal.mealOptionDefinition_meal.map((option) =>
              Object.freeze({
                id: option.optionId,
                label: option.label,
                note: option.useWhen,
                // An imported option may reuse the items of another option, of any meal.
                items: readItems(
                  option.items ??
                    (option.referenceOptionId
                      ? (options.get(option.referenceOptionId)?.items ?? null)
                      : null),
                ),
              }),
            ),
          ),
        });
      }),
    ),
    dayTypes: Object.freeze(
      version.nutritionDayTypeDefinition_plan.map((dayType) =>
        Object.freeze({
          id: dayType.dayTypeId,
          label: dayType.label,
          minimumKcal: dayType.minimumKcal,
          maximumKcal: dayType.maximumKcal,
          note: dayType.mealRule,
          mealIds: Object.freeze(
            dayType.nutritionDayTypeMeal_dayType.map((entry) => mealIds.get(entry.mealId)!),
          ),
        }),
      ),
    ),
  });
}

/** Food, quantity, and unit of stored items; anything else an imported item has is not edited. */
function readItems(value: Prisma.JsonValue | null): readonly NutritionPlanItem[] {
  if (!Array.isArray(value)) return Object.freeze([]);
  return Object.freeze(
    value.flatMap((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
      const food = typeof entry.food === "string" ? entry.food : null;
      if (!food) return [];
      const textOrNull = (field: unknown) => (typeof field === "string" ? field : null);
      return [
        Object.freeze({ food, quantity: textOrNull(entry.quantity), unit: textOrNull(entry.unit) }),
      ];
    }),
  );
}

function civilToday(now: Date): Date {
  const civilDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
  return new Date(`${civilDate}T00:00:00.000Z`);
}

function signSave(command: SaveNutritionPlanCommand): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        planId: command.planId,
        expectedRevision: command.expectedRevision,
        composition: command.composition,
      }),
    )
    .digest("hex");
}
