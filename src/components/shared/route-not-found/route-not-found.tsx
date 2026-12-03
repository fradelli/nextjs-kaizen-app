import { Button } from "@fradelli/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@fradelli/ui/card";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { routeNotFoundStyles } from "./route-not-found.styles";

export function RouteNotFound() {
  const t = useTranslations("routeStates.notFound");
  return (
    <section className={routeNotFoundStyles.root} aria-labelledby="route-not-found-title">
      <Card className={routeNotFoundStyles.card}>
        <CardHeader>
          <CardTitle asChild>
            <h1 id="route-not-found-title" className={routeNotFoundStyles.title}>
              {t("title")}
            </h1>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild>
            <Link href="/workout">{t("action")}</Link>
          </Button>
        </CardFooter>
      </Card>
    </section>
  );
}
