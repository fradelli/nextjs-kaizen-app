import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RouteNotFound } from "@/components/shared/route-not-found/route-not-found";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("routeStates.notFound");
  return { title: `${t("title")} · Kaizen` };
}

export default function NotFound() {
  return <RouteNotFound />;
}
