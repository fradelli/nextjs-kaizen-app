import type { ReactNode, RefObject } from "react";
export type TrainingActivityModalProps = Readonly<{
  placement?: "center" | "right";
  restoreFocusRef?: RefObject<HTMLElement | null>;
  title: string;
  description?: string;
  children: ReactNode;
  footer: ReactNode;
  busy: boolean;
  onRequestClose: () => void;
}>;
