export type TrainingDurationProps = Readonly<{
  /** Whole seconds of activity. */
  seconds: number;
  /** Names the clock for assistive technology, such as "Active time". */
  label?: string;
}>;
