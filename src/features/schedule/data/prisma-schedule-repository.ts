import "server-only";
import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  scheduleCommandSchema,
  ScheduleMutationError,
  type ScheduleCommand,
  type ScheduleOutcome,
  type ScheduleSaved,
} from "../application/schedule-command";
import { writeSchedule } from "./schedule-writer";

const maxAttempts = 3;

export class PrismaScheduleRepository {
  constructor(
    private readonly client: PrismaClient,
    private readonly workspaceId: string,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(input: unknown): Promise<ScheduleOutcome> {
    const parsed = scheduleCommandSchema.safeParse(input);
    if (!parsed.success) return { status: "invalid", code: "invalid_command" };
    const now = this.clock();
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await this.runOnce(parsed.data, now);
      } catch (error) {
        if (error instanceof ScheduleMutationError)
          return { status: error.status, code: error.code };
        if (!isConcurrent(error)) throw error;
      }
    }
    return { status: "conflict", code: "concurrent_change" };
  }

  /** The receipt makes a replay of the same operation return the result it already had. */
  private runOnce(command: ScheduleCommand, now: Date): Promise<ScheduleSaved> {
    const { workspaceId } = this;
    const { operationId } = command;
    const commandHash = hashOf(command);
    return this.client.$transaction(
      async (tx) => {
        const receipt = await tx.agendaMutationReceipt.findUnique({
          where: { workspaceId_operationId: { workspaceId, operationId } },
        });
        if (receipt) {
          if (receipt.commandHash !== commandHash)
            throw new ScheduleMutationError("conflict", "operation_reused");
          return receipt.result as unknown as ScheduleSaved;
        }
        const result = await writeSchedule({ tx, workspaceId, now }, command);
        await tx.agendaMutationReceipt.create({
          data: { workspaceId, operationId, commandHash, result },
        });
        return result;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15_000 },
    );
  }
}

/** A serialization failure, or a replay that raced on the unique key of the receipt. */
function isConcurrent(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  return (
    error.code === "P2034" ||
    (error.code === "P2002" && String(error.meta?.modelName) === "AgendaMutationReceipt")
  );
}

function hashOf(command: ScheduleCommand) {
  return createHash("sha256")
    .update(JSON.stringify(canonical(command)))
    .digest("hex");
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value;
}
