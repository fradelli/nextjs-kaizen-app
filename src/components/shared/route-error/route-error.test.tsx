import { afterEach, describe, expect, it, vi } from "vitest";

import { cleanup, fireEvent, render, screen } from "../../../../tests/support/render-localized";
import { RouteError } from "./route-error";

afterEach(cleanup);

describe("RouteError", () => {
  it("names its region, explains the failure, and retries", () => {
    const retry = vi.fn();
    render(
      <RouteError
        titleId="failed"
        title="Não foi possível abrir"
        description="Algo deu errado."
        onRetry={retry}
        actions={<button type="button">Voltar</button>}
      />,
    );
    expect(screen.getByRole("region", { name: "Não foi possível abrir" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Não foi possível abrir" })).toBeVisible();
    expect(screen.getByText("Algo deu errado.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
