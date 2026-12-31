"use client";

import { Input } from "@fradelli/ui/input";
import { useState } from "react";

import { workoutExercisesStyles } from "../../workout-exercises.styles";
import { formatSetTarget, readSetNumber, readSetTarget } from "../../workout-exercises.utils";
import type { WorkoutSetInputProps } from "./workout-set-input.types";

/** A value of a prescribed set. It applies on Enter or when the person leaves it, and Esc gives up. */
export function WorkoutSetInput({
  label,
  value,
  kind,
  optional = false,
  readOnly = false,
  disabled,
  onCommit,
}: WorkoutSetInputProps) {
  const [typed, setTyped] = useState<string | null>(null);

  function commit() {
    if (typed === null) return;
    setTyped(null);
    const target = kind === "target" ? readSetTarget(typed) : null;
    const next = kind === "target" ? target && formatSetTarget(target) : readSetNumber(typed, kind);
    if (next === null || (next === "" && !optional) || next === value) return;
    onCommit(next);
  }

  return (
    <Input
      aria-label={label}
      // The numeric keyboard of a phone may have no dash to type a range.
      inputMode={inputModes[kind]}
      autoComplete="off"
      className={workoutExercisesStyles.input}
      value={typed ?? value}
      readOnly={readOnly}
      disabled={disabled}
      onChange={(event) => setTyped(event.currentTarget.value)}
      onFocus={(event) => {
        if (!readOnly) event.currentTarget.select();
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        else if (event.key === "Escape" && typed !== null) {
          event.stopPropagation();
          setTyped(null);
        }
      }}
    />
  );
}

const inputModes = { integer: "numeric", decimal: "decimal", target: "text" } as const;
