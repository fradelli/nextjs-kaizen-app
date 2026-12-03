import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";

import en from "../../../../messages/en.json";
import { cleanup, render, screen } from "../../../../tests/support/render-localized";
import { RouteNotFound } from "./route-not-found";

afterEach(cleanup);

describe("RouteNotFound", () => {
  it("explains the missing page and links back to the schedule", () => {
    render(<RouteNotFound />);
    expect(screen.getByRole("region", { name: "Página não encontrada" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible();
    expect(
      screen.getByText(
        "Este endereço não corresponde a nenhuma página do Kaizen. Confira o link ou volte para a agenda.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir para a agenda" })).toHaveAttribute(
      "href",
      "/workout",
    );
  });

  it("follows the resolved locale", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <RouteNotFound />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to the schedule" })).toBeVisible();
  });
});
