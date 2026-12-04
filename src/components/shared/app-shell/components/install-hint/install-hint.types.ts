/** Chrome's install event; the DOM library does not type it yet. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type InstallHintPlatform = "android" | "ios";

export type InstallPromptWindow = Window & {
  __kaizenInstallPrompt?: BeforeInstallPromptEvent | null;
};
