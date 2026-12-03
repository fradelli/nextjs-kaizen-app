"use client";

import dynamic from "next/dynamic";

import { useBrowserLocale } from "@/i18n/browser-locale";
import { fontVariables } from "./fonts";
import "./globals.css";

// Loaded on demand: the screen carries both message catalogs, which every page would otherwise
// download.
const GlobalErrorState = dynamic(() =>
  import("@/components/shared/global-error-state/global-error-state").then(
    (module) => module.GlobalErrorState,
  ),
);

export default function GlobalError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  const locale = useBrowserLocale();
  return (
    <html lang={locale} className={`${fontVariables} dark kaizen-static-motion`}>
      <body>
        <title>Kaizen</title>
        <GlobalErrorState locale={locale} retry={retry} />
      </body>
    </html>
  );
}
