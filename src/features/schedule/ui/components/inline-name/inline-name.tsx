"use client";
import { useRef, useState, type Ref } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { Input } from "@fradelli/ui/input";

/** Names a new item or renames one in its place. Typing stays local until Enter, Escape or blur. */
export function InlineName({
  label,
  initialName,
  isNew = false,
  save,
  done,
  ref,
}: {
  label: string;
  initialName: string;
  /** A new item is saved even with the suggested name. */
  isNew?: boolean;
  /** Resolves to null when the name was not saved. */
  save: (name: string) => Promise<unknown>;
  done: () => void;
  ref?: Ref<HTMLInputElement>;
}) {
  const t = useTranslations("schedule");
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Enter also takes the focus away; only the first of the two commits.
  const committed = useRef(false);
  async function commit(value: string) {
    if (committed.current) return;
    committed.current = true;
    const next = value.trim() || initialName;
    if (!isNew && next === initialName) return done();
    setName(next);
    setSaving(true);
    if (await save(next)) return done();
    committed.current = false;
    setSaving(false);
    setFailed(true);
  }
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <Input
        ref={ref}
        autoFocus
        aria-label={label}
        className="h-6 min-w-0 flex-1 px-1 text-xs"
        value={name}
        maxLength={200}
        readOnly={saving}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => void commit(name)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== "Escape") return;
          event.stopPropagation();
          event.preventDefault();
          void commit(event.key === "Escape" ? initialName : name);
        }}
      />
      {failed && (
        <Button variant="ghost" size="sm" disabled={saving} onClick={() => void commit(name)}>
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
