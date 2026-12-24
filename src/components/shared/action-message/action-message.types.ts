import type { ReactNode } from "react";

export type ActionMessageProps = Readonly<{
  /** `error` is announced at once; `success` and `neutral` wait for the reader to be idle. */
  tone: "error" | "success" | "neutral";
  children: ReactNode;
}>;
