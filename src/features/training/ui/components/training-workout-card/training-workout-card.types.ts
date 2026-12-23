import type { LinkCardProps } from "@/components/shared/link-card/link-card.types";
import type { PublicTrainingSessionDto } from "@/features/training/application/training-dto";

export type TrainingWorkoutCardProps = Readonly<{
  href: string;
  session: PublicTrainingSessionDto;
  /** Letter of a main workout in the plan order; `null` for a warm-up. */
  marker: string | null;
}> &
  Pick<LinkCardProps, "editTitle" | "menu">;
