import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SectionHeader } from "./section-header";

afterEach(cleanup);

describe("SectionHeader", () => {
  it("names its section at the section title size", () => {
    render(
      <section aria-labelledby="warmups">
        <SectionHeader id="warmups" title="Warm-ups" actions={<button type="button">Add</button>} />
      </section>,
    );
    expect(screen.getByRole("region", { name: "Warm-ups" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: "Warm-ups" }).className).toContain(
      "fd-text-card",
    );
    expect(screen.getByRole("button", { name: "Add" })).toBeVisible();
  });
});
