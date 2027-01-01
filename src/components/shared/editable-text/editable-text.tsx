"use client";

import { Button } from "@fradelli/ui/button";
import { Pencil } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState, useTransition } from "react";

import { editableTextStyles } from "./editable-text.styles";
import type { EditableTextProps } from "./editable-text.types";

type End = "keyboard" | "blur";

/**
 * A text with a pencil beside it. The pencil makes the text editable where it is, in the same
 * style and all selected, so typing replaces it. Enter or leaving the text saves; Esc gives up;
 * an error keeps the text editable and shows below it. The saved text shows at once, until a new
 * `value` arrives.
 */
export function EditableText({
  initiallyEditing = false,
  readOnly = false,
  disabled = false,
  value,
  children,
  onSave,
  label,
  editLabel,
  placeholder,
  maxLength,
  textClassName,
}: EditableTextProps) {
  const [editing, setEditing] = useState(initiallyEditing);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // The saved text, shown until the `value` it replaced changes.
  const [saved, setSaved] = useState<Readonly<{ from: string | null; to: string }> | null>(null);
  // A new value ends it for good, so going back to an earlier name shows that name.
  if (saved && saved.from !== value) setSaved(null);
  // A text that cannot change shows only its value: what was typed or just saved is given up.
  if ((readOnly || disabled) && (editing || saved || error)) {
    setEditing(false);
    setSaved(null);
    setError(null);
  }
  const current = saved && saved.from === value ? saved.to : value;
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const pencil = useRef<HTMLButtonElement>(null);
  // Set once the text is saving or closing, so the blur that follows does nothing.
  const settled = useRef(false);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (editing) {
      input.current?.scrollIntoView?.({ block: "nearest" });
      input.current?.focus();
      input.current?.select();
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      pencil.current?.focus();
    }
  }, [editing]);

  function close(end: End) {
    restoreFocus.current = end === "keyboard";
    setError(null);
    setEditing(false);
  }

  function save(end: End) {
    if (settled.current) return;
    settled.current = true;
    const next = (input.current?.value ?? "").trim().replace(/\s+/g, " ");
    if (next === (current ?? "")) {
      close(end);
      return;
    }
    startTransition(async () => {
      const failure = await onSave(next);
      if (failure) {
        setError(failure);
        settled.current = false;
        // Leaving the text keeps the error in view without pulling focus back.
        if (end === "keyboard") input.current?.focus();
        return;
      }
      setSaved({ from: value, to: next });
      close(end);
    });
  }

  return (
    <Fragment>
      {editing ? (
        <span className={[editableTextStyles.field, textClassName].filter(Boolean).join(" ")}>
          <input
            ref={input}
            defaultValue={current ?? ""}
            placeholder={placeholder}
            maxLength={maxLength}
            autoComplete="off"
            enterKeyHint="done"
            readOnly={pending}
            aria-label={label}
            aria-busy={pending || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={editableTextStyles.input}
            onBlur={() => save("blur")}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                save("keyboard");
              } else if (event.key === "Escape" && !settled.current) {
                event.preventDefault();
                settled.current = true;
                close("keyboard");
              }
            }}
          />
          {error ? (
            <span id={errorId} role="alert" className={editableTextStyles.error}>
              {error}
            </span>
          ) : null}
        </span>
      ) : (
        children(current)
      )}
      {readOnly ? null : (
        <Button
          ref={pencil}
          type="button"
          variant="ghost"
          size="icon-sm"
          className={editableTextStyles.pencil}
          data-no-drag
          disabled={disabled}
          aria-label={editLabel(current)}
          // Pressing the pencil while editing must not take focus from the text, which would save it.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (editing) return;
            settled.current = false;
            setEditing(true);
          }}
        >
          <Pencil aria-hidden />
        </Button>
      )}
    </Fragment>
  );
}
