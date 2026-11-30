import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@fradelli/ui/button";

/** Arrow that opens other dates. */
export function CalendarDateLink({
  href,
  label,
  navigate,
  className,
  children,
}: {
  href: string;
  label: string;
  navigate: (href: string) => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <Button size="icon" className={className} variant="ghost" tone="neutral" asChild>
      <Link
        prefetch={false}
        href={href}
        aria-label={label}
        onNavigate={(event) => {
          event.preventDefault();
          navigate(href);
        }}
      >
        {children}
      </Link>
    </Button>
  );
}
