// Release tooling only. Never bundle this file or a GoatCounter API token in the app.
import { appendFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const disabled = Object.freeze({ site: null, total: null });
const liveSnapshot = "https://is2js.github.io/naksaeng/bunfirvil/hit-counter.json";
const siteCode = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const natural = (n) => Number.isSafeInteger(n) && n >= 0;
const request = () => ({ redirect: "manual", signal: AbortSignal.timeout(12_000) });

export async function collectSnapshot({
  site = "", token = "", fetcher = fetch, warn = console.warn,
}) {
  // No placeholder hostname, cross-origin redirects, or fallback to site-wide stats.
  if (!site && !token) return disabled;
  if (!siteCode.test(site) || !token.trim()) {
    warn("HIT disabled: set the dedicated site code and read-only stats secret.");
    return disabled;
  }
  const origin = `https://${site}.goatcounter.com`;
  try {
    // Do not activate tracking on a public dashboard or expose the native
    // counter: its public API accepts arbitrary start/end dates.
    const dash = await fetcher(origin + "/", request());
    const loginLocation = dash.headers.get("location");
    await dash.body?.cancel();
    if (dash.status !== 303 || !loginLocation ||
        new URL(loginLocation, origin).href !== origin + "/user/new") {
      warn("HIT disabled: the dashboard must require login.");
      return disabled;
    }
    const native = await fetcher(origin + "/counter/TOTAL.json", request());
    await native.body?.cancel();
    if (native.status !== 403) {
      warn("HIT disabled: turn off the public GoatCounter visitor counter.");
      return disabled;
    }

    const url = new URL("/api/v0/stats/total", origin);
    // GoatCounter's omitted start means the last 7 days, NOT lifetime.
    // This predates the playground and its dedicated, newly provisioned counter.
    url.searchParams.set("start", "2026-01-01T00:00:00Z");
    url.searchParams.set("path_by_name", "true");
    url.searchParams.set("include_paths", "/playground");
    const response = await fetcher(url, {
      ...request(),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      throw new Error();
    }
    const { total, total_events: events } = await response.json();
    if (!natural(total) || !natural(events) || total < events) throw new Error();
    // The remainder of this response includes private daily/hourly statistics.
    return { site, total: total - events };
  } catch {
    // Never print an upstream body, fetch exception, or request headers in CI logs.
    warn("HIT disabled: could not verify private settings or read a valid total.");
    return disabled;
  }
}

export async function differsFromLive(snapshot, fetcher = fetch) {
  try {
    const response = await fetcher(liveSnapshot, { ...request(), cache: "no-store" });
    if (response.status !== 200) return true;
    const previous = await response.json();
    return Object.keys(previous).length !== 2 ||
      previous.site !== snapshot.site || previous.total !== snapshot.total;
  } catch {
    return true;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await collectSnapshot({
    site: process.env.GOATCOUNTER_SITE, token: process.env.GOATCOUNTER_STATS_TOKEN,
  });
  if (process.argv[2] === "--check") {
    // Output only the boolean. Public workflow logs must not contain a time series.
    await appendFile(process.env.GITHUB_OUTPUT, `changed=${await differsFromLive(snapshot)}\n`);
  } else {
    await writeFile("dist/bunfirvil/hit-counter.json", JSON.stringify(snapshot) + "\n", "utf8");
  }
}
