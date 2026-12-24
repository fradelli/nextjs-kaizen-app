import { actionMessageStyles } from "./action-message.styles";
import type { ActionMessageProps } from "./action-message.types";

/**
 * One sentence about what a person just did, next to the control they used. A message with its own
 * title or buttons is a design system `Alert`.
 */
export function ActionMessage({ tone, children }: ActionMessageProps) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={actionMessageStyles[tone]}>
      {children}
    </p>
  );
}
