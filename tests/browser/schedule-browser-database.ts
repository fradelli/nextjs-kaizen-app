// Browser tests use their own disposable server because Next development only accepts kaizen_local.
export function scheduleBrowserDatabaseUrl() {
  const value = process.env.SCHEDULE_BROWSER_DATABASE_URL;
  if (!value)
    throw new Error("Set SCHEDULE_BROWSER_DATABASE_URL for the disposable browser database.");
  const url = new URL(value);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "55440" ||
    url.pathname !== "/kaizen_local"
  )
    throw new Error(
      "Browser tests require the isolated loopback server on port 55440, database kaizen_local.",
    );
  return value;
}
