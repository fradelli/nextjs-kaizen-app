export type WorkoutTitleProps = Readonly<{
  id: string;
  name: string;
  /** Without it, the name is read only. Resolves to what to correct, or `null` when it is kept. */
  onRename?: (name: string) => Promise<string | null>;
  /** Opens with the name selected, as for a workout just added. */
  initiallyEditing?: boolean;
}>;
