import { useTranslations } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";
import styles from "./app-shell.module.css";
import type { AppShellProps } from "./app-shell.types";
import { AppShellNavigation } from "./components/app-shell-navigation/app-shell-navigation";
import { InstallHint } from "./components/install-hint/install-hint";
import { KaizenLogo } from "./components/kaizen-logo/kaizen-logo";
import { ActiveTrainingBar } from "@/features/training/ui/components/active-training-bar/active-training-bar";

export function AppShell({ children, workoutRunAction }: AppShellProps) {
  const t = useTranslations("shell");
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#conteudo-principal">
        {t("skip")}
      </a>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-md text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-transform active:translate-y-px"
            aria-label={t("home")}
            prefetch={false}
          >
            <KaizenLogo />
          </Link>
        </div>
      </header>

      <AppShellNavigation />

      <main id="conteudo-principal" className={styles.content} tabIndex={-1}>
        {children}
      </main>
      {/* It reads the address, which a static page only has in the browser. */}
      <Suspense>
        <ActiveTrainingBar runAction={workoutRunAction} />
      </Suspense>
      <InstallHint />
    </div>
  );
}
