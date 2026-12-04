import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../../../tests/support/render-localized";
import { trainingActivityDraftKey } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { TRAINING_ACTIVITY_DRAFT_EVENT } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.constants";
import type { TrainingActivityExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import {
  INSTALL_HINT_DISMISSAL_MS,
  INSTALL_HINT_DISMISSED_KEY,
  INSTALL_PROMPT_CAPTURE_SCRIPT,
} from "./install-hint.constants";
import type { BeforeInstallPromptEvent, InstallPromptWindow } from "./install-hint.types";
import { InstallHint } from "./install-hint";

let pathname = "/workout";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IOS_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IOS_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const IOS_FIREFOX =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15";
const IOS_EDGE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/131.0.2903.68 Mobile/15E148 Safari/605.1.15";
const DESKTOP_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const draft: TrainingActivityExecutionDraft = {
  version: 1,
  activityId: "one",
  civilDate: "2026-11-11",
  activityName: "Superiores",
  expectedRevision: 0,
  status: "in_progress",
  startedAt: "2026-11-11T12:00:00Z",
  intervals: [{ startedAt: "2026-11-11T12:00:00Z", endedAt: null }],
  exercises: {},
};

function useAgent(userAgent: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: userAgent, configurable: true });
}

function installEvent(outcome: "accepted" | "dismissed") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as BeforeInstallPromptEvent;
  const prompt = vi.fn(() => Promise.resolve());
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome, platform: "web" }) });
  return { event, prompt };
}

async function offerInstall(outcome: "accepted" | "dismissed" = "accepted") {
  const offer = installEvent(outcome);
  act(() => {
    window.dispatchEvent(offer.event);
  });
  await screen.findByRole("complementary", { name: "Baixar o app" });
  return offer;
}

beforeEach(() => {
  pathname = "/workout";
  localStorage.clear();
  useAgent(ANDROID_CHROME);
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({ matches: false })),
  });
  Reflect.deleteProperty(window.navigator, "standalone");
  (window as InstallPromptWindow).__kaizenInstallPrompt = null;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("InstallHint", () => {
  it("offers the native install dialog on Android and hides after the user accepts", async () => {
    render(<InstallHint />);
    const { event, prompt } = await offerInstall("accepted");

    expect(event.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));

    await waitFor(() => expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument());
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(INSTALL_HINT_DISMISSED_KEY)).toBeNull();
  });

  it("treats a refusal in the native dialog as a dismissal", async () => {
    render(<InstallHint />);
    await offerInstall("dismissed");

    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));

    await waitFor(() => expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument());
    expect(Number(localStorage.getItem(INSTALL_HINT_DISMISSED_KEY))).toBeGreaterThan(0);
  });

  it("uses the event that the early capture script kept before the card mounted", async () => {
    const addEventListener = vi.spyOn(window, "addEventListener");
    new Function(INSTALL_PROMPT_CAPTURE_SCRIPT)();
    const capture = addEventListener.mock.calls[0]?.[1] as EventListener;
    addEventListener.mockRestore();
    const { event } = installEvent("accepted");

    window.dispatchEvent(event);
    render(<InstallHint />);

    expect(event.defaultPrevented).toBe(true);
    expect(await screen.findByRole("button", { name: "Instalar" })).toBeInTheDocument();
    window.removeEventListener("beforeinstallprompt", capture);
  });

  it("hides after the browser reports the installation", async () => {
    render(<InstallHint />);
    await offerInstall();

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
  });

  it("shows the Share steps on iOS Safari without an install button", async () => {
    useAgent(IOS_SAFARI);
    render(<InstallHint />);

    expect(await screen.findByText("Toque em Compartilhar")).toBeInTheDocument();
    expect(screen.getByText("Escolha “Adicionar à Tela de Início”")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Instalar" })).not.toBeInTheDocument();
  });

  it.each([
    ["Chrome", IOS_CHROME],
    ["Firefox", IOS_FIREFOX],
    ["Edge", IOS_EDGE],
  ])("shows no card in %s on iOS", async (_name, userAgent) => {
    useAgent(userAgent);
    render(<InstallHint />);

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
  });

  it("shows no card on desktop even when the browser offers installation", async () => {
    useAgent(DESKTOP_CHROME);
    render(<InstallHint />);

    act(() => {
      window.dispatchEvent(installEvent("accepted").event);
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
  });

  it("shows no card in standalone display mode", async () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn((query: string) => ({ matches: query === "(display-mode: standalone)" })),
    });
    render(<InstallHint />);

    act(() => {
      window.dispatchEvent(installEvent("accepted").event);
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
  });

  it("shows no card when iOS opens Kaizen from the home screen", async () => {
    useAgent(IOS_SAFARI);
    Object.defineProperty(window.navigator, "standalone", { value: true, configurable: true });
    render(<InstallHint />);

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
  });

  it("stays hidden for 30 days after the user closes it", async () => {
    useAgent(IOS_SAFARI);
    render(<InstallHint />);
    fireEvent.click(await screen.findByRole("button", { name: "Fechar" }));

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
    const dismissedAt = Number(localStorage.getItem(INSTALL_HINT_DISMISSED_KEY));
    cleanup();

    render(<InstallHint />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
    cleanup();

    localStorage.setItem(
      INSTALL_HINT_DISMISSED_KEY,
      String(dismissedAt - INSTALL_HINT_DISMISSAL_MS - 1),
    );
    render(<InstallHint />);
    expect(await screen.findByText("Baixar o app")).toBeInTheDocument();
  });

  it("shows no card while a workout is active", async () => {
    useAgent(IOS_SAFARI);
    localStorage.setItem(
      trainingActivityDraftKey(draft.civilDate, draft.activityId),
      JSON.stringify(draft),
    );
    render(<InstallHint />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();

    localStorage.clear();
    act(() => {
      window.dispatchEvent(new CustomEvent(TRAINING_ACTIVITY_DRAFT_EVENT));
    });
    expect(await screen.findByText("Baixar o app")).toBeInTheDocument();
  });

  it("shows no card on the workout execution route", async () => {
    useAgent(IOS_SAFARI);
    pathname = "/workout/activity/one";
    render(<InstallHint />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByText("Baixar o app")).not.toBeInTheDocument();
  });
});
