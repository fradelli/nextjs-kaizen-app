import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PageLayout } from "./page-layout";

afterEach(cleanup);

describe("PageLayout", () => {
  it("names the page region by its title", () => {
    render(
      <PageLayout as="article" aria-labelledby="title">
        <h1 id="title">Plan</h1>
      </PageLayout>,
    );
    expect(screen.getByRole("article", { name: "Plan" }).className).toContain("gap-6");
  });
});
