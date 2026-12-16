import { cleanup, render, screen } from "@testing-library/react";
import Link from "next/link";
import { afterEach, describe, expect, it } from "vitest";

import { PageHeader, PageTitle } from "./page-header";

afterEach(cleanup);

describe("PageHeader", () => {
  it("shows the title at the page title size with its extras, description, and actions", () => {
    render(
      <section aria-labelledby="page-title">
        <PageHeader
          back={<Link href="/back">Back</Link>}
          marker={<span data-testid="marker" />}
          title={<PageTitle id="page-title">Plan</PageTitle>}
          titleExtras={<span>Active</span>}
          description="3 workouts"
          actions={<button type="button">More</button>}
        />
      </section>,
    );
    const title = screen.getByRole("heading", { level: 1, name: "Plan" });
    expect(title.className).toContain("fd-text-section");
    expect(screen.getByRole("region", { name: "Plan" })).toBeVisible();
    expect(screen.getByText("Active")).toBeVisible();
    expect(screen.getByText("3 workouts")).toBeVisible();
    expect(screen.getByRole("button", { name: "More" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Back" })).toBeVisible();
  });

  it("leaves out the parts it is not given", () => {
    const { container } = render(<PageHeader title={<PageTitle id="t">Plans</PageTitle>} />);
    expect(container.querySelector("p")).toBeNull();
  });
});
