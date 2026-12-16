import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MetaList } from "./meta-list";

afterEach(cleanup);

describe("MetaList", () => {
  it("reads each fact with its hidden label and hides the separators", () => {
    const { container } = render(
      <MetaList
        items={[
          { key: "count", value: "6 exercises" },
          { key: "duration", srLabel: "Planned duration:", value: "~ 40 min" },
        ]}
      />,
    );
    expect(screen.getByText("6 exercises")).toBeVisible();
    expect(screen.getByText("Planned duration:")).toHaveClass("sr-only");
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1);
  });
});
