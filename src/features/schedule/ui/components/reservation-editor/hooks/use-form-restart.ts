import { useState } from "react";

/**
 * Key of a form that restarts from the saved values when its record changes elsewhere, such as by a
 * gesture. A conflict also brings the new record, but then the form keeps what was typed.
 */
export function useFormRestart(revision: number) {
  const [form, setForm] = useState({ key: 0, revision, keepsTyped: false });
  if (form.revision !== revision)
    setForm({ key: form.keepsTyped ? form.key : form.key + 1, revision, keepsTyped: false });
  const keepTyped = (keepsTyped: boolean) => setForm((current) => ({ ...current, keepsTyped }));
  return { key: form.key, keepTyped };
}
