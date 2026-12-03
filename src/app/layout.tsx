import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { AppShell } from "@/components/shared/app-shell/app-shell";
import { fontVariables } from "./fonts";
import "./globals.css";

export const viewport: Viewport = { viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return {
    title: "Kaizen",
    description: t("description"),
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
      <body>
        <NextIntlClientProvider>
          <AppShell>{children}</AppShell>
          {workout}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
