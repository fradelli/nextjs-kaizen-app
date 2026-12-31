"use client";

import { Button } from "@fradelli/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@fradelli/ui/dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { TrainingSetAddProps } from "./training-set-add.types";

/** Adds a set during a workout, after choosing whether it is a warm-up. */
export function TrainingSetAdd({ disabled, onAdd }: TrainingSetAddProps) {
  const t = useTranslations("training");
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<"work" | "warmup">("work");
  return (
    <>
      <Button
        type="button"
        tone="general"
        disabled={disabled}
        data-no-drag
        onClick={() => {
          setKind("work");
          setAdding(true);
        }}
      >
        {t("addSet")}
      </Button>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent closeLabel={t("closeForm")}>
          <DialogTitle>{t("addSet")}</DialogTitle>
          <div className="flex gap-2">
            <Button
              variant={kind === "work" ? "default" : "outline"}
              onClick={() => setKind("work")}
            >
              {t("workSetType")}
            </Button>
            <Button
              variant={kind === "warmup" ? "default" : "outline"}
              onClick={() => setKind("warmup")}
            >
              {t("warmupSetType")}
            </Button>
          </div>
          <Button
            onClick={() => {
              onAdd(kind);
              setAdding(false);
            }}
          >
            {t("addSet")}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
