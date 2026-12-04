import { readActiveTrainingDrafts } from "@/features/training/ui/components/active-training-bar/active-training-bar.utils";
import { INSTALL_HINT_DISMISSAL_MS, INSTALL_HINT_DISMISSED_KEY } from "./install-hint.constants";

// Browsers on iOS that reuse the Safari engine but cannot add to the home screen the same way.
const OTHER_IOS_BROWSERS =
  /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser|FBAN|FBAV|Instagram|Line\//;

export function isPhone(userAgent: string) {
  return /Android|iPhone|iPod/.test(userAgent);
}

export function isIosSafari(userAgent: string) {
  return (
    /iPhone|iPod/.test(userAgent) &&
    /Version\/[\d.]+.*Safari\//.test(userAgent) &&
    !OTHER_IOS_BROWSERS.test(userAgent)
  );
}

export function isStandalone(win: Window) {
  const standaloneDisplay =
    typeof win.matchMedia === "function" && win.matchMedia("(display-mode: standalone)").matches;
  return (
    standaloneDisplay || (win.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isInstallHintDismissed(storage: Storage, now: number) {
  const dismissedAt = Number(storage.getItem(INSTALL_HINT_DISMISSED_KEY));
  return dismissedAt > 0 && now - dismissedAt < INSTALL_HINT_DISMISSAL_MS;
}

export function isWorkoutActive(pathname: string | null, storage: Storage) {
  return (
    Boolean(pathname?.startsWith("/workout/activity/")) ||
    readActiveTrainingDrafts(storage).length > 0
  );
}
