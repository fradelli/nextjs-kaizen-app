import type { ReactNode } from "react";

export type NutritionConfirmDialogProps = Readonly<{
  title: string;
  description: ReactNode;
  /** Absent for a notice with a single close button. */
  confirmLabel?: string;
  cancelLabel: string;
  onConfirm?: () => void;
  onClose: () => void;
}>;
