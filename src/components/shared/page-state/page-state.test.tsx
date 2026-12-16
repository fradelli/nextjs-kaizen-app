import { cleanup, render, screen } from "@testing-library/react";
import Link from "next/link";
import { afterEach, describe, expect, it } from "vitest";

import { PageState } from "./page-state";

afterEach(cleanup);

describe("PageState", () => {
  it("names its region by the title and shows the description and actions", () => {
    render(
      <PageState
        titleId="missing"
        title="Page not found"
        headingLevel={1}
        description="Check the link."
        actions={<Link href="/workout">Go to the schedule</Link>}
        layout="page"
      />,
    );
    expect(screen.getByRole("region", { name: "Page not found" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    expect(screen.getByText("Check the link.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to the schedule" })).toBeVisible();
  });

  it("uses a section heading inside a page", () => {
    render(<PageState titleId="empty" title="No plans" />);
    expect(screen.getByRole("heading", { level: 2, name: "No plans" })).toBeVisible();
  });
});
