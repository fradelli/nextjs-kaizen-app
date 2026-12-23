import Link from "next/link";
import { Button } from "@fradelli/ui/button";

import type { DateStepLinkProps } from "./date-step-link.types";

/** Arrow that opens another date, as in the calendar toolbar. */
export function DateStepLink({ href, label, navigate, className, children }: DateStepLinkProps) {
  return (
    <Button size="icon" className={className} variant="ghost" tone="neutral" asChild>
      <Link
        prefetch={false}
        href={href}
        aria-label={label}
        onNavigate={
          navigate
            ? (event) => {
                event.preventDefault();
                navigate(href);
              }
            : undefined
        }
      >
        {children}
      </Link>
    </Button>
  );
}
