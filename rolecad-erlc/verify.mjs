// SPDX-License-Identifier: GPL-3.0-only
// Run with node --test verify.mjs. Every request is intercepted before it leaves this process.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createBridge, link } from "./erlc.mjs";

const env = { ERLC_SERVER_KEY: "test-server", ROLECAD_KEY: "rcad_test" };
const startedAt = Math.floor(Date.now() / 1000);
const sample = {
  CallNumber: 401, StartedAt: startedAt, Team: "Police", Position: [-654.6, 666.5],
  Description: "Collision", PositionDescriptor: "Park Street", Caller: 12345, Players: [45678],
};
const game = { EmergencyCalls: [sample], CurrentPlayers: 6, JoinKey: "test-join-key" };

function setup(t, respond) {
  const folder = mkdtempSync(join(tmpdir(), "rolecad-erlc-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  t.mock.method(globalThis, "fetch", (url, options) => {
    assert.equal(options.redirect, "error");
    return respond(new URL(url), options);
  });
  return join(folder, "state.json");
}

test("single-server credentials stay on their respective hosts and only new calls survive restart", async (t) => {
  const payloads = [];
  const file = setup(t, (url, options) => {
    if (url.hostname === "api.erlc.gg") {
      assert.equal(url.href, "https://api.erlc.gg/v2/server?EmergencyCalls=true");
      assert.deepEqual(options.headers, { "server-key": env.ERLC_SERVER_KEY });
      return Response.json({ ...game, EmergencyCalls: [sample, sample, { ...sample, StartedAt: startedAt - 3600 }] });
    }
    assert.equal(url.hostname, "rolecad.app");
    assert.equal(options.method, "POST");
    assert.deepEqual(options.headers, { authorization: "Bearer rcad_test", "content-type": "application/json" });
    const data = JSON.parse(options.body);
    if (url.pathname === "/api/game/heartbeat") {
      assert.deepEqual(data, { framework: "erlc", version: "0.1.0", players: 6, units: [] });
      return Response.json({ units: {} });
    }
    assert.equal(url.pathname, "/api/game/call");
    payloads.push(data);
    return Response.json({ number: 12 });
  });
  const poll = createBridge(env, file);
  assert.deepEqual(await poll(), { sent: 1, skipped: 0, wait: 10 });
  assert.equal((await poll()).sent, 0);
  assert.equal((await createBridge(env, file)()).sent, 0);
  const externalId = `erlc:${startedAt}:401`;
  assert.deepEqual(payloads, [{
    externalId, title: "ER:LC 911 #401", body: "Collision", location: "Park Street",
    priority: 2, targets: ["police"], x: -654.6, y: -666.5,
  }]);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), [externalId]);
});

test("opt-in shares only positions of linked, on-duty responders on the matching team", async (t) => {
  const beats = [];
  const location = { LocationX: 123, LocationZ: -456, BuildingNumber: "12", StreetName: "Park Street", PostalCode: "218" };
  const file = setup(t, (url, options) => {
    if (url.hostname === "api.erlc.gg") {
      assert.equal(url.searchParams.get("Players"), "true");
      assert.equal(options.headers.Authorization, "test-app");
      return Response.json({ ...game, EmergencyCalls: [], Players: [
        { Player: "Officer:12345", Team: "Sheriff", Location: location },
        { Player: "Civilian:22345", Team: "Civilian", Location: location },
        { Player: "WrongTeam:32345", Team: "DOT", Location: location },
        { Player: "Absent:42345", Team: "Police", Location: location },
      ] });
    }
    beats.push(JSON.parse(options.body).units);
    return Response.json({ units: {
      "erlc:12345": ["Unit 1", "available", "police"], "erlc:22345": ["Unit 2", "busy", "police"],
      "erlc:32345": ["Unit 3", "available", "police"],
    } });
  });
  const poll = createBridge({ ...env, ERLC_POSITIONS: "true", ERLC_GLOBAL_KEY: "test-app" }, file);
  await poll();
  await poll();
  assert.deepEqual(beats, [[], [{ id: "erlc:12345", location: "12 Park Street 218", x: 123, y: 456 }]]);
});

test("a lost acknowledgement reuses its externalId, even when the next API snapshot has no calls", async (t) => {
  const ids = [];
  const file = setup(t, (url, options) => {
    if (url.hostname === "api.erlc.gg") return Response.json(ids.length ? { ...game, EmergencyCalls: [] } : game);
    if (url.pathname.endsWith("/heartbeat")) return Response.json({ units: {} });
    ids.push(JSON.parse(options.body).externalId);
    if (ids.length === 1) throw new Error("private response data");
    return Response.json({ number: 12 });
  });
  const poll = createBridge(env, file);
  await assert.rejects(poll, { message: "RoleCAD connection failed.", retrySeconds: 10 });
  assert.equal((await poll()).sent, 1);
  assert.deepEqual(ids, [`erlc:${startedAt}:401`, `erlc:${startedAt}:401`]);
});

test("respect Retry-After, stop on a bad key and reject broken checkpoints", async (t) => {
  const responses = [
    Response.json({ retry_after: 90 }, { status: 429, headers: { "Retry-After": "183" } }),
    Response.json({ code: 2002 }, { status: 403 }),
    Response.json({ code: 3002 }, { status: 400 }),
  ];
  const file = setup(t, () => responses.shift());
  const poll = createBridge(env, file);
  await assert.rejects(poll, { retrySeconds: 183 });
  await assert.rejects(poll, { message: "ER:LC HTTP 403.", retrySeconds: null });
  await assert.rejects(poll, { retrySeconds: 120 });
  writeFileSync(file, "invalid state");
  assert.throws(() => createBridge(env, file), /checkpoint/);
});

test("link only accepts a numeric Roblox ID with a one-time RoleCAD code and surfaces rejection", async (t) => {
  let sent = 0;
  setup(t, (url, options) => {
    sent++;
    assert.equal(url.href, "https://rolecad.app/api/game/link");
    assert.deepEqual(JSON.parse(options.body), { id: "erlc:0012", code: "ABC234" });
    return Response.json({ error: "code" });
  });
  await assert.rejects(link(env.ROLECAD_KEY, "username", "ABC234"), /numeric/);
  await assert.rejects(link(env.ROLECAD_KEY, "12", "ABC234"), /rejected/);
  assert.equal(sent, 1);
});

test("route fire and tow requests, omit invalid coordinates and skip unrecognised teams", async (t) => {
  const calls = [];
  const file = setup(t, (url, options) => {
    if (url.hostname === "api.erlc.gg") {
      return Response.json({ ...game, EmergencyCalls: [
        { ...sample, Team: "Fire/EMS", Description: "Block\0ed road", Position: [null, 21] },
        { ...sample, Team: "DOT", CallNumber: 402, Position: [24000, 21] },
        { ...sample, Team: "Unknown", CallNumber: 403 },
        null,
      ] }, { headers: { "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": String(Math.ceil(Date.now() / 1000) + 60) } });
    }
    if (url.pathname.endsWith("/heartbeat")) return Response.json({ units: {} });
    calls.push(JSON.parse(options.body));
    return Response.json({ number: calls.length });
  });
  const result = await createBridge(env, file)();
  assert.equal(result.sent, 2);
  assert.equal(result.skipped, 2);
  assert.ok(result.wait >= 59);
  assert.equal(calls[0].body, "Blocked road");
  assert.deepEqual(calls.map((call) => call.targets), [["fire", "ems"], ["mechanic"]]);
  assert.ok(calls.every((call) => call.x === undefined && call.y === undefined));
});

test("misplaced RoleCAD keys never reach ER:LC", () => {
  assert.throws(() => createBridge({ ...env, ERLC_SERVER_KEY: env.ROLECAD_KEY }), /ERLC_SERVER_KEY/);
  assert.throws(() => createBridge({ ...env, ERLC_GLOBAL_KEY: env.ROLECAD_KEY }), /ERLC_GLOBAL_KEY/);
});
