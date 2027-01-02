import type { ReactNode } from "react";

import type { ActiveTrainingBarProps } from "@/features/training/ui/components/active-training-bar/active-training-bar.types";

export type AppShellProps = Readonly<{
  children: ReactNode;
  workoutRunAction: ActiveTrainingBarProps["runAction"];
}>;
