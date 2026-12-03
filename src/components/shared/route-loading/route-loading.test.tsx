import { afterEach, describe, expect, it } from "vitest";

import { cleanup, render, screen } from "../../../../tests/support/render-localized";
import { RouteLoading } from "./route-loading";

afterEach(cleanup);

describe("RouteLoading", () => {
  it("announces the busy schedule while the route reads its data", () => {
    render(<RouteLoading />);
    expect(screen.getByRole("region", { name: "Carregando a agenda" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Carregando a agenda");
  });
});
