// SPDX-License-Identifier: GPL-3.0-only
import { open } from "node:fs/promises";
import { constants } from "node:fs";
import { isAbsolute, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

class BridgeError extends Error {
  constructor(message, fatal = false) {
    super(message);
    this.fatal = fatal;
  }
}

async function snapshot(directory) {
  const file = await open(join(directory, "rolecad-zomboid.txt"), constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    if (!(await file.stat()).isFile()) return null;
    const buffer = Buffer.alloc(4097);
    const { bytesRead } = await file.read(buffer);
    return bytesRead > 4096 ? null : buffer.toString("utf8", 0, bytesRead);
  } finally {
    await file.close();
  }
}

export function parseSnapshot(text, now) {
  if (!text || text.length > 4096) return null;
  const rows = text.trimEnd().split(/\r?\n/);
  const header = /^PZ1 (\d{10}) (\d{1,4})$/.exec(rows.shift());
  if (!header || rows.pop() !== "END" || rows.length > 20) return null;
  const stamp = Number(header[1]);
  const players = Number(header[2]);
  if (stamp > now + 5 || stamp < now - 35 || players > 4096) return null;
  const calls = [];
  for (const row of rows) {
    if (!/^\d{10} \d{1,10} -?\d{1,5} -?\d{1,5} -?\d{1,3}$/.test(row)) return null;
    const [at, sequence, x, y, floor] = row.split(" ").map(Number);
    if (at > stamp || Math.abs(x) > 20000 || Math.abs(y) > 20000 || Math.abs(floor) > 100) return null;
    if (at < now - 180) continue;
    calls.push({
      externalId: `zomboid:${at}-${sequence}`, title: "Survivor requesting rescue",
      location: `Tile ${x}, ${y} · Floor ${floor}`, x, y: -y,
      priority: 1, targets: ["police", "ems", "fire"],
    });
  }
  return { players, calls };
}

export function createPoll(env, send = fetch) {
  const { ROLECAD_KEY: key, ZOMBOID_LUA_DIR: directory } = env;
  if (!/^rcad_[a-zA-Z0-9_-]+$/.test(key) || !directory || !isAbsolute(directory)) {
    throw new BridgeError("Set ROLECAD_KEY and an absolute ZOMBOID_LUA_DIR in .env.", true);
  }
  async function post(action, data) {
    const response = await send(`https://rolecad.app/api/game/${action}`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const fatal = [400, 401, 403, 404].includes(response.status);
      throw new BridgeError(`RoleCAD returned HTTP ${response.status}. Check the community game and server key.`, fatal);
    }
    const result = await response.json();
    if (result?.error || (action === "call" ? !Number.isInteger(result?.number) : !result?.units)) {
      throw new BridgeError("RoleCAD did not acknowledge the request.");
    }
  }

  const acknowledged = new Set();
  return async function poll() {
    const text = await snapshot(directory).catch(() => null);
    const data = parseSnapshot(text, Math.floor(Date.now() / 1000));
    if (!data) throw new BridgeError("No current snapshot. Check the game server, Lua cache path and clock.");
    await post("heartbeat", { framework: "zomboid", version: "0.1.0", players: data.players });
    for (const id of acknowledged) if (!data.calls.some((call) => id === call.externalId)) acknowledged.delete(id);
    let count = 0;
    for (const call of data.calls) {
      if (acknowledged.has(call.externalId)) continue;
      await post("call", call);
      acknowledged.add(call.externalId);
      count++;
      if (count === 4) break;
    }
    return count;
  };
}

async function run() {
  const poll = createPoll(process.env);
  let connected = false;
  let delay = 5;
  while (true) {
    try {
      const count = await poll();
      if (!connected) console.log("Project Zomboid connected to RoleCAD.");
      if (count) console.log(`Acknowledged ${count} rescue request(s).`);
      connected = true;
      delay = 5;
    } catch (error) {
      if (error instanceof BridgeError && error.fatal) throw error;
      connected = false;
      delay = Math.min(delay * 2, 60);
      console.warn(error instanceof BridgeError ? error.message : "Cannot reach RoleCAD. Retrying.");
    }
    await sleep(delay * 1000);
  }
}

if (import.meta.main) {
  run().catch((error) => {
    console.error(error instanceof BridgeError ? error.message : "Bridge stopped. Check the configuration.");
    process.exitCode = 1;
  });
}
