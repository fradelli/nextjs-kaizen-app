import type { ReactNode } from "react";

import styles from "./workout-metrics.module.css";

/** The strip of the workout screen with its clock, totals, and muscle map. */
export function WorkoutMetrics({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={styles.root}>{children}</div>;
}
