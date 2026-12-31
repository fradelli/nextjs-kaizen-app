export type TrainingSetAddProps = Readonly<{
  disabled?: boolean;
  onAdd: (kind: "work" | "warmup") => void;
}>;
