import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/fonts", () => ({ fontVariables: "font-sans font-heading" }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (key === "title" ? "Página não encontrada" : key),
}));

import GlobalError from "@/app/global-error";
import NotFound, { generateMetadata } from "@/app/not-found";
import TrainingError from "@/app/workout/error";
import WorkoutLoading from "@/app/workout/loading";
import { render as renderLocalized } from "./support/render-localized";

afterEach(() => {
  cleanup();
  document.cookie = "kaizen_locale=; max-age=0";
});

describe("route state files", () => {
  it("show the dedicated screen and title for a missing route", async () => {
    renderLocalized(<NotFound />);
    expect(screen.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible();
    await expect(generateMetadata()).resolves.toEqual({ title: "Página não encontrada · Kaizen" });
  });

  it("show the loading screen while the workout route reads data", () => {
    renderLocalized(<WorkoutLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando a agenda");
  });

  it("retry a workout route that failed, inside its page", () => {
    const retry = vi.fn();
    renderLocalized(<TrainingError error={new Error("read failed")} reset={retry} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("render a whole document in the browser locale when the root layout fails", async () => {
    document.cookie = "kaizen_locale=pt-BR";
    render(<GlobalError error={new Error("root layout failed")} retry={vi.fn()} />, {
      container: document,
    });
    expect(document.documentElement).toHaveAttribute("lang", "pt-BR");
    expect(document.documentElement).toHaveClass("dark", "font-sans", "font-heading");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Não foi possível carregar o Kaizen" }),
    ).toBeVisible();
  });
});
