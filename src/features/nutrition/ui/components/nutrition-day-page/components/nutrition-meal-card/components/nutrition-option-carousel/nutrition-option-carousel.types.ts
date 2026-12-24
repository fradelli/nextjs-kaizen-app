import type { ReactNode } from "react";

export type NutritionOptionCarouselProps = Readonly<{
  /** Names the carousel, such as the meal. */
  label: string;
  current: number;
  onCurrentChange: (index: number) => void;
  /** One card per option. */
  slides: readonly ReactNode[];
}>;
