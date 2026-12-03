import { describe, expect, it } from "vitest";

import { readBrowserLocale } from "./browser-locale";

describe("readBrowserLocale", () => {
  it("prefers the saved locale cookie, like the server", () => {
    expect(readBrowserLocale("theme=dark; kaizen_locale=pt-BR", ["en-US"])).toBe("pt-BR");
    expect(readBrowserLocale("kaizen_locale=en", ["pt-BR"])).toBe("en");
  });

  it("falls back to the browser languages in order", () => {
    expect(readBrowserLocale("", ["fr-FR", "pt-PT", "en"])).toBe("pt-BR");
    expect(readBrowserLocale("kaizen_locale=fr", ["en-GB"])).toBe("en");
    expect(readBrowserLocale("", [])).toBe("en");
  });
});
