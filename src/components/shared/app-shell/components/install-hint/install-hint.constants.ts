export const INSTALL_HINT_DISMISSED_KEY = "kaizen:install-hint:dismissed-at";
export const INSTALL_HINT_DISMISSAL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Runs before hydration, because Chrome may fire `beforeinstallprompt` before React mounts.
 * It keeps the event in `window.__kaizenInstallPrompt` and stops the browser's own banner.
 */
export const INSTALL_PROMPT_CAPTURE_SCRIPT =
  "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__kaizenInstallPrompt=e;});";
