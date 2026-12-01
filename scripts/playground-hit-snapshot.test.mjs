import assert from "node:assert/strict";
import test from "node:test";
import { collectSnapshot, differsFromLive } from "./playground-hit-snapshot.mjs";

const off = { site: null, total: null };
const credentials = { site: "owned-test", token: "test-only-secret" };
const privateDashboard = () => new Response(null, { status: 303, headers: { location: "/user/new" } });
const closedCounter = () => new Response(null, { status: 403 });
const run = (options) => collectSnapshot({ ...credentials, warn() {}, ...options });
const sequence = (...responses) => async () => responses.shift();

test("unconfigured, partial and unsafe destinations make no request", async () => {
  for (const config of [
    { site: "", token: "" }, { site: "", token: "unused" }, { site: "owned-test", token: "" },
    { site: "acme/path" }, { site: "https://evil.invalid" }, { site: "user@evil.invalid" },
  ]) {
    let calls = 0;
    assert.deepEqual(await run({ ...config, fetcher() { calls++; } }), off);
    assert.equal(calls, 0);
  }
});

test("disclose only the path's lifetime non-event visits, dropping all private API fields", async () => {
  const calls = [];
  const upstream = { total: 47, total_events: 3, total_utc: 105,
    stats: [{ day: "private-day", hourly: [15, 20, 12] }], unrelated: "private" };
  const next = sequence(privateDashboard(), closedCounter(), Response.json(upstream));
  const snapshot = await run({ fetcher(url, opts) { calls.push([new URL(url), opts]); return next(); } });
  assert.deepEqual(snapshot, { site: "owned-test", total: 44 });
  assert.deepEqual(calls.map(([url]) => url.pathname), ["/", "/counter/TOTAL.json", "/api/v0/stats/total"]);
  for (const [url, opts] of calls) {
    assert.equal(url.origin, "https://owned-test.goatcounter.com");
    assert.equal(opts.redirect, "manual");
    assert.equal(url.href.includes(credentials.token), false);
  }
  assert.equal(calls[0][1].headers, undefined);
  assert.equal(calls[1][1].headers, undefined);
  const [url, opts] = calls[2];
  assert.equal(opts.headers.Authorization, "Bearer test-only-secret");
  assert.equal(opts.headers["Content-Type"], "application/json");
  assert.equal(url.searchParams.get("path_by_name"), "true");
  assert.equal(url.searchParams.get("include_paths"), "/playground");
  assert.equal(url.searchParams.get("start"), "2026-01-01T00:00:00Z");
});

test("verified empty site publishes a real zero; unavailable does not", async () => {
  assert.deepEqual(await run({ fetcher: sequence(privateDashboard(), closedCounter(),
    Response.json({ total: 0, total_events: 0, stats: [] })) }), { site: "owned-test", total: 0 });
  for (const response of [Response.json({ total: null }), Response.json({ total: 7, total_events: 8 }),
    Response.json({ total: "4", total_events: 0 }), new Response(null, { status: 401 }),
    new Response("not-json"), new Response(null, { status: 302 })]) {
    assert.deepEqual(await run({ fetcher: sequence(privateDashboard(), closedCounter(), response) }), off);
  }
  assert.deepEqual(await run({ fetcher() { throw new Error("network timeout"); } }), off);
});

test("unexpected privacy settings never send a token", async () => {
  for (const responses of [
    [new Response("public dashboard")],
    [new Response(null, { status: 303, headers: { location: "https://elsewhere.invalid/user/new" } })],
    [privateDashboard(), Response.json({ count: 123 })],
  ]) {
    const next = sequence(...responses);
    let calls = 0;
    assert.deepEqual(await run({ fetcher(url, opts) {
      assert.equal(opts.headers, undefined);
      calls++;
      return next();
    } }), off);
    assert.equal(calls, responses.length);
  }
});

test("don't run a new Pages build when the only public values are unchanged", async () => {
  const snapshot = { site: "owned-test", total: 17 };
  const read = (value) => async (url, opts) => {
    assert.equal(url, "https://is2js.github.io/naksaeng/bunfirvil/hit-counter.json");
    assert.equal(opts.headers, undefined);
    return Response.json(value);
  };
  assert.equal(await differsFromLive(snapshot, read(snapshot)), false);
  assert.equal(await differsFromLive(snapshot, read({ ...snapshot, total: 16 })), true);
  assert.equal(await differsFromLive(snapshot, read({ ...snapshot, day: "unexpected" })), true);
  assert.equal(await differsFromLive(off, read(snapshot)), true);
  assert.equal(await differsFromLive(snapshot, async () => new Response(null, { status: 404 })), true);
});
