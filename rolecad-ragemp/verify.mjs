// SPDX-License-Identifier: GPL-3.0-only
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { EventEmitter } from "node:events";
import crypto from "node:crypto";

const source = readFileSync(new URL("./index.js", import.meta.url), "utf8");
function start(key = "rcad_test", response = 200) {
  const commands = {}, requests = [], chat = [], logs = [];
  const player = { position: { x: -120, y: 30, z: 7 }, dimension: 2, outputChatBox: message => chat.push(message) };
  const mp = {
    players: { length: 5, exists: p => p === player },
    events: { addCommand: (name, fn) => { commands[name] = fn; } },
  };
  const https = {
    request(url, options, handle) {
      const req = new EventEmitter();
      req.end = raw => {
        requests.push({ url, options, data: JSON.parse(raw) });
        const res = Object.assign(new EventEmitter(), { statusCode: response, setEncoding() {} });
        handle(res);
        res.emit("data", JSON.stringify(url.endsWith("/call") ? { number: 42 } : { latest: "0.1.0" }));
        res.emit("end");
        req.emit("close");
      };
      return req;
    },
  };
  runInNewContext(source, {
    process: { env: { ROLECAD_KEY: key } }, require: id => ({ crypto, https })[id], mp,
    console: { log: s => logs.push(s), warn: s => logs.push(s) }, setTimeout() {}, clearTimeout() {},
  });
  return { requests, commands, player, chat, logs };
}

test("no key means no commands or requests", () => {
  const { commands, requests } = start("");
  assert.deepEqual(Object.keys(commands), []);
  assert.equal(requests.length, 0);
});

test("emergency calls use server coordinates, private headers and a shared cooldown", async () => {
  const { requests, commands, player, chat, logs } = start();
  await commands.cad911(player);
  await commands.cad911(player, "Test\ncollision");
  await commands.cadtow(player, "Duplicate");
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0].data, { framework: "ragemp", version: "0.1.0", players: 5 });
  const { url, options, data } = requests[1];
  assert.equal(url, "https://rolecad.app/api/game/call");
  assert.equal(options.headers.authorization, "Bearer rcad_test");
  assert.match(data.externalId, /^ragemp:[a-f0-9]{32}$/);
  assert.deepEqual(data, { externalId: data.externalId, title: "RAGE:MP 911", body: "Test collision",
    priority: 1, targets: ["police", "ems", "fire"], x: -120, y: 30, location: "X -120 Y 30 Z 7 · Dimension 2" });
  assert.match(chat[1], /#42/);
  assert.match(chat[2], /30 seconds/);
  assert.doesNotMatch(JSON.stringify({ logs, chat, data }), /rcad_test/);
});

test("a rejected tow request never reports a successful delivery", async () => {
  const { requests, commands, player, chat } = start("rcad_test", 403);
  await commands.cadtow(player, "Tow");
  assert.deepEqual(requests[1].data.targets, ["mechanic"]);
  assert.match(chat[0], /no confirmation/);
});

test("invalid positions stay local and disconnected players get no replies", async () => {
  const { requests, commands, player, chat } = start();
  player.position.x = Infinity;
  await commands.cad911(player, "Collision");
  assert.equal(requests.length, 1);
  await commands.cadtow({ ...player, position: { x: 1, y: 2, z: 3 } }, "Tow");
  assert.equal(requests.length, 2);
  assert.equal(chat.length, 1);
});
