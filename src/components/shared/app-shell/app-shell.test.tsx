import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/pt-BR.json";
import { cleanup, render, screen } from "../../../../tests/support/render-localized";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "./app-shell";

vi.mock("./components/app-shell-navigation/app-shell-navigation", () => ({
  AppShellNavigation: () => <nav aria-label="Navegação principal" />,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/nutrition",
  useRouter: () => ({ refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AppShell", () => {
  it("organiza landmarks e salto de conteúdo em torno da composição recebida", () => {
    render(
      <NextIntlClientProvider locale="pt-BR" messages={messages}>
        <AppShell workoutRunAction={vi.fn()}>
          <h1>Dieta</h1>
        </AppShell>
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.queryByText("kaizen")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kaizen — início" })).toHaveAttribute("href", "/");
    expect(screen.queryByText(/- kaizen/i)).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Navegação principal" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pular para o conteúdo" })).toHaveAttribute(
      "href",
      "#conteudo-principal",
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", "conteudo-principal");
    expect(screen.getByRole("heading", { level: 1, name: "Dieta" })).toBeInTheDocument();
  });
});
