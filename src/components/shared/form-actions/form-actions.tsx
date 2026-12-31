import type { ReactNode } from "react";

/**
 * The buttons of a form. Pressing one does not take the focus from the field, because the error of
 * the field just left would move the button before the click ends, and the click would be lost.
 */
export function FormActions({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div
      className="flex flex-wrap justify-end gap-2"
      onMouseDown={(event) => event.preventDefault()}
    >
      {children}
    </div>
  );
}
