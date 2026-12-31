import { cleanup, render, screen, within } from "../../../../../../tests/support/render-localized";
import { usePathname, useSearchParams } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppShellNavigation } from "./app-shell-navigation";
import {
  buildAppShellNavigationHref,
  isAppShellNavigationItemActive,
} from "./app-shell-navigation.utils";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(),
  useSearchParams: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/nutrition");
  vi.mocked(useSearchParams).mockReturnValue(
    new URLSearchParams() as ReturnType<typeof useSearchParams>,
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AppShellNavigation", () => {
  it("preserva a data civil sem copiar parâmetros alheios", () => {
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("date=2026-09-28&extra=ignored") as ReturnType<typeof useSearchParams>,
    );
    render(<AppShellNavigation />);
    expect(screen.getByRole("link", { name: "Agenda" })).toHaveAttribute(
      "href",
      "/workout?date=2026-09-28",
    );
    expect(screen.getByRole("link", { name: "Alimentação" })).toHaveAttribute(
      "href",
      "/nutrition?date=2026-09-28",
    );
    expect(screen.getByRole("link", { name: "Programas" })).toHaveAttribute(
      "href",
      "/programs?date=2026-09-28",
    );
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
  });
  it("renderiza somente os destinos primários e marca a rota atual", () => {
    render(<AppShellNavigation />);

    const navigation = screen.getByRole("navigation", { name: "Navegação principal" });
    const links = within(navigation).getAllByRole("link");

    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "Alimentação",
      "Treinos",
      "Agenda",
      "Programas",
    ]);
    expect(within(navigation).getByRole("link", { name: "Alimentação" })).toHaveAttribute(
      "href",
      "/nutrition",
    );
    expect(within(navigation).getByRole("link", { name: "Alimentação" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(navigation).getByRole("link", { name: "Treinos" })).toHaveAttribute(
      "href",
      "/training",
    );
    expect(within(navigation).getByRole("link", { name: "Agenda" })).toHaveAttribute(
      "href",
      "/workout",
    );
    expect(within(navigation).getByRole("link", { name: "Programas" })).toHaveAttribute(
      "href",
      "/programs",
    );
    expect(within(navigation).getByRole("link", { name: "Programas" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("marca a área atual inclusive em uma subrota", () => {
    vi.mocked(usePathname).mockReturnValue("/workout/sessao");

    render(<AppShellNavigation />);

    expect(screen.getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Alimentação" })).not.toHaveAttribute("aria-current");
  });

  it.each(["/programs", "/programs/training_2026_09_v1"])(
    "marca Programas como atual em %s",
    (pathname) => {
      vi.mocked(usePathname).mockReturnValue(pathname);

      render(<AppShellNavigation />);

      expect(screen.getByRole("link", { name: "Programas" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(screen.getByRole("link", { name: "Agenda" })).not.toHaveAttribute("aria-current");
      expect(screen.getByRole("link", { name: "Alimentação" })).not.toHaveAttribute("aria-current");
    },
  );
});

describe("AppShellNavigation current item", () => {
  function currentItems(pathname: string, search = "") {
    vi.mocked(usePathname).mockReturnValue(pathname);
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams(search) as ReturnType<typeof useSearchParams>,
    );
    render(<AppShellNavigation />);
    return screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.getAttribute("aria-label"));
  }

  it.each([
    ["/training", ""],
    ["/programs/plan-1", "workout=t1&from=training"],
  ])("marks only Treinos on %s?%s", (pathname, search) => {
    expect(currentItems(pathname, search)).toEqual(["Treinos"]);
  });

  it.each([
    ["/programs/plan-1", "workout=t1"],
    ["/programs/plan-1", "workout=t1&from=https://evil"],
    ["/programs/plan-1", "workout=t1&from=//evil"],
    ["/programs/plan-1", "workout=t1&from=training&from=training"],
    ["/programs/plan-1", "from=training"],
    ["/programs", "from=training"],
  ])("marks only Programas on %s?%s", (pathname, search) => {
    expect(currentItems(pathname, search)).toEqual(["Programas"]);
  });
});

describe("buildAppShellNavigationHref", () => {
  it.each([null, "", "2026-02-30", "2026-13-01", "28/09/2026", "invalid"])(
    "descarta data inválida %s",
    (date) => {
      expect(buildAppShellNavigationHref("/workout", date)).toBe("/workout");
    },
  );
  it("preserva uma data real de ano bissexto", () => {
    expect(buildAppShellNavigationHref("/nutrition", "2024-02-29")).toBe(
      "/nutrition?date=2024-02-29",
    );
  });
});

describe("isAppShellNavigationItemActive", () => {
  it("aceita a rota exata e suas subrotas", () => {
    expect(isAppShellNavigationItemActive("/nutrition", "/nutrition")).toBe(true);
    expect(isAppShellNavigationItemActive("/nutrition/refeicoes", "/nutrition")).toBe(true);
  });

  it("não confunde rotas apenas com prefixo semelhante", () => {
    expect(isAppShellNavigationItemActive("/nutritions", "/nutrition")).toBe(false);
    expect(isAppShellNavigationItemActive("/workout", "/nutrition")).toBe(false);
  });
});
