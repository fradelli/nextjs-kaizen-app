import type { ReactNode, RefObject, SubmitEventHandler } from "react";

export type ConfirmDialogProps = Readonly<{
  title: string;
  description?: ReactNode;
  /** What the person decides before confirming, such as a select. */
  children?: ReactNode;
  /** Absent for a notice with a single close button. */
  confirmLabel?: string;
  /** Shown instead of `confirmLabel` while the action runs. */
  pendingLabel?: string;
  /** The safe answer: it keeps everything as it is. */
  cancelLabel: string;
  /** A second way to go on, between the safe answer and the action, that loses something. */
  alternative?: Readonly<{ label: string; onSelect: () => void }>;
  /** `danger` loses something and starts with the focus on the safe answer. */
  tone?: "general" | "start" | "danger";
  /** While the action runs, nothing closes the dialog. */
  pending?: boolean;
  error?: string | null;
  /** Submits a form instead of calling `onConfirm`; `children` holds its fields. */
  form?: Readonly<{
    action: (data: FormData) => void;
    onSubmit?: SubmitEventHandler<HTMLFormElement>;
  }>;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  /** The caller closes the dialog, at once or after the action succeeds. */
  onConfirm?: () => void;
  onClose: () => void;
}>;
