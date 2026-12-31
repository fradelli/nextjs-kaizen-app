export type WorkoutRestFieldProps = Readonly<{
  /** Such as `90`, or `60–90` when the sets differ; empty without a rest. */
  value: string;
  onChange: (restSeconds: number | null) => void;
}>;
