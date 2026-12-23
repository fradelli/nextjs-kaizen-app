import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/fonts", () => ({ fontVariables: "font-sans font-heading" }));
const { back } = vi.hoisted(() => ({ back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (key === "title" ? "Página não encontrada" : key),
}));

import InterceptedWorkoutError from "@/app/@workout/error";
import GlobalError from "@/app/global-error";
import NotFound, { generateMetadata } from "@/app/not-found";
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

  it("retry or leave a workout opened over another page that failed", () => {
    const retry = vi.fn();
    renderLocalized(<InterceptedWorkoutError error={new Error("read failed")} retry={retry} />);
    expect(screen.getByRole("dialog", { name: "Treino" })).toHaveTextContent(
      "Não foi possível carregar o treino",
    );
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Voltar à página anterior" }));
    expect(back).toHaveBeenCalledOnce();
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
