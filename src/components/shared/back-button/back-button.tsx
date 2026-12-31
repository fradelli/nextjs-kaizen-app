"use client";

import { Button } from "@fradelli/ui/button";
import { ArrowBigLeft } from "lucide-react";
import Link from "next/link";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import type { BackButtonProps } from "./back-button.types";

/** The app's way back: an arrow button that names where it goes. */
export function BackButton({ href, label, className, onClick }: BackButtonProps) {
  const arrow = <ArrowBigLeft size={20} aria-hidden="true" focusable="false" />;
  return (
    <Button tone="general" variant="default" size="icon" className={className} asChild>
      <ControlTooltip label={label}>
        {href === undefined ? (
          <button type="button" onClick={onClick} aria-label={label}>
            {arrow}
          </button>
        ) : (
          <Link href={href} onClick={onClick} aria-label={label}>
            {arrow}
          </Link>
        )}
      </ControlTooltip>
    </Button>
  );
}
