"use client";

import { Button } from "@fradelli/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@fradelli/ui/item";
import { Share, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { TRAINING_ACTIVITY_DRAFT_EVENT } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.constants";
import { INSTALL_HINT_DISMISSED_KEY } from "./install-hint.constants";
import type {
  BeforeInstallPromptEvent,
  InstallHintPlatform,
  InstallPromptWindow,
} from "./install-hint.types";
import {
  isInstallHintDismissed,
  isIosSafari,
  isPhone,
  isStandalone,
  isWorkoutActive,
} from "./install-hint.utils";
import styles from "./install-hint.module.css";

function readDismissed() {
  try {
    return isInstallHintDismissed(window.localStorage, Date.now());
  } catch {
    return false;
  }
}

export function InstallHint() {
  const t = useTranslations("shell.installHint");
  const pathname = usePathname();
  const [platform, setPlatform] = useState<InstallHintPlatform | null>(null);
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [workoutActive, setWorkoutActive] = useState(false);

  useEffect(() => {
    const userAgent = window.navigator.userAgent;
    if (!isPhone(userAgent) || isStandalone(window) || readDismissed()) return;
    const installWindow = window as InstallPromptWindow;
    function offer(event: BeforeInstallPromptEvent) {
      setPromptEvent(event);
      setPlatform("android");
    }
    function capture(event: Event) {
      event.preventDefault();
      offer(event as BeforeInstallPromptEvent);
    }
    function installed() {
      installWindow.__kaizenInstallPrompt = null;
      setPromptEvent(null);
      setPlatform(null);
    }
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    const timer = window.setTimeout(() => {
      const earlyEvent = installWindow.__kaizenInstallPrompt;
      if (earlyEvent) offer(earlyEvent);
      else if (isIosSafari(userAgent)) setPlatform("ios");
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  useEffect(() => {
    function read() {
      try {
        setWorkoutActive(isWorkoutActive(pathname, window.localStorage));
      } catch {
        setWorkoutActive(Boolean(pathname?.startsWith("/workout/activity/")));
      }
    }
    const timer = window.setTimeout(read, 0);
    window.addEventListener("storage", read);
    window.addEventListener(TRAINING_ACTIVITY_DRAFT_EVENT, read);
    window.addEventListener("focus", read);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", read);
      window.removeEventListener(TRAINING_ACTIVITY_DRAFT_EVENT, read);
      window.removeEventListener("focus", read);
    };
  }, [pathname]);

  if (!platform || workoutActive) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(INSTALL_HINT_DISMISSED_KEY, String(Date.now()));
    } catch {
      /* Without storage the card still closes for this visit. */
    }
    setPlatform(null);
  }

  async function install() {
    const event = promptEvent;
    if (!event) return;
    // The browser accepts one prompt() per event.
    (window as InstallPromptWindow).__kaizenInstallPrompt = null;
    setPromptEvent(null);
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === "dismissed") dismiss();
      else setPlatform(null);
    } catch {
      setPlatform(null);
    }
  }

  return (
    <Item
      variant="outline"
      size="sm"
      role="complementary"
      aria-label={t("title")}
      data-install-hint
      className={`${styles.hint} bg-surface-elevated`}
    >
      <ItemMedia>
        <Image src="/brand/kaizen-symbol.png" alt="" width={32} height={32} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{t("title")}</ItemTitle>
        {platform === "ios" ? (
          <ol className={styles.steps}>
            <li>
              <span className={styles.step}>
                {t("iosShare")}
                <Share size={16} aria-hidden="true" />
              </span>
            </li>
            <li>{t("iosAdd")}</li>
          </ol>
        ) : (
          <ItemDescription>{t("androidDescription")}</ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        {platform === "android" ? (
          <Button size="sm" onClick={() => void install()}>
            {t("install")}
          </Button>
        ) : null}
        <Button variant="ghost" size="icon" aria-label={t("close")} onClick={dismiss}>
          <X size={20} aria-hidden="true" />
        </Button>
      </ItemActions>
    </Item>
  );
}
