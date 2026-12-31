import type { ReactNode, Ref } from "react";

export type WorkoutScreenProps = Readonly<{
  /** Receives focus when the screen replaces another view of the same page. */
  ref?: Ref<HTMLElement>;
  back: ReactNode;
  /** The actions of the moment, such as save and start, or finish and discard. */
  tools: ReactNode;
  /** The name of the workout; absent when the content names itself, as a warm-up does. */
  title?: ReactNode;
  titleId?: string;
  description?: ReactNode;
  badge?: ReactNode;
  /** The clock, the totals, and the muscle map. */
  metrics?: ReactNode;
  /** The warm-up of the workout, closed until the person opens it. */
  warmup?: ReactNode;
  children: ReactNode;
}>;
