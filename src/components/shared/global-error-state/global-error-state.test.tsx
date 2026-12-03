import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GlobalErrorState } from "./global-error-state";

afterEach(cleanup);

describe("GlobalErrorState", () => {
  it("explains the failure without the root layout and lets the user retry", () => {
    const retry = vi.fn();
    render(<GlobalErrorState locale="pt-BR" retry={retry} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Não foi possível carregar o Kaizen" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Uma falha inesperada interrompeu o aplicativo. Tente novamente; se continuar, recarregue a página mais tarde.",
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("translates the screen for the browser locale", () => {
    render(<GlobalErrorState locale="en" retry={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Kaizen could not load" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
