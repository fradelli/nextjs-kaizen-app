import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { AppShell } from "@/components/shared/app-shell/app-shell";
import { INSTALL_PROMPT_CAPTURE_SCRIPT } from "@/components/shared/app-shell/components/install-hint/install-hint.constants";
import { fontVariables } from "./fonts";
import "./globals.css";

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#000000" };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return {
    title: "Kaizen",
    description: t("description"),
    appleWebApp: { capable: true, title: "Kaizen", statusBarStyle: "black" },
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
}

export default async function RootLayout({
  children,
  workout,
}: Readonly<{ children: ReactNode; workout?: ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${fontVariables} dark kaizen-static-motion`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_CAPTURE_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <AppShell>{children}</AppShell>
          {workout}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
