// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync, renameSync, writeFileSync } from "node:fs";

const VERSION = "0.1.0";
const CAD = "https://rolecad.app/api/game/";
const ERLC = "https://api.erlc.gg/v2/server?EmergencyCalls=true";
const FRESH_SECONDS = 300;

// Only fixed diagnostic messages may leave the bridge. Neither key nor API data belongs in logs.
export class BridgeError extends Error {
  constructor(message, retrySeconds = null) {
    super(message);
    this.retrySeconds = retrySeconds;
  }
}

async function request(service, url, options) {
  let response;
  try {
    response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new BridgeError(`${service} connection failed.`, 10);
  }
  const data = await response.json().catch(() => null);
  const headers = response.headers;
  const reset = Number(headers.get("x-ratelimit-reset")) - Date.now() / 1000;
  const exhausted = headers.get("x-ratelimit-remaining") === "0";
  const wait = exhausted && reset > 0 ? Math.ceil(reset) : 0;
  if (response.status === 429) {
    const delay = Math.ceil(Math.max(60, wait, Number(headers.get("retry-after")) || 0, Number(data?.retry_after) || 0));
    throw new BridgeError(`${service} rate limit.`, delay);
  }
  if (service === "ER:LC" && data?.code === 3002) throw new BridgeError("ER:LC server offline.", 120);
  if (!response.ok) {
    // Invalid credentials and requests must not be retried indefinitely.
    throw new BridgeError(`${service} HTTP ${response.status}.`, response.status >= 500 ? Math.max(10, wait) : null);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new BridgeError(`${service} returned invalid JSON.`, Math.max(30, wait));
  }
  return { data, wait };
}

async function send(key, action, payload) {
  if (!/^rcad_\S+$/.test(key)) throw new BridgeError("Set ROLECAD_KEY.");
  const { data } = await request("RoleCAD", CAD + action, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (data.error) throw new BridgeError(`RoleCAD rejected ${action}.`);
  return data;
}

const playerId = (id) => `erlc:${id.padStart(4, "0")}`;
export async function link(key, id, code) {
  if (!/^[1-9]\d{0,15}$/.test(id) || !/^[A-HJ-NP-Z2-9]{6}$/i.test(code)) {
    throw new BridgeError("Enter a verified numeric Roblox user ID and a fresh six-character RoleCAD code.");
  }
  await send(key, "link", { id: playerId(id), code });
}

// Keep untrusted text valid for the UTF-8 database, including when a length cap splits an emoji.
const text = (value) => typeof value === "string" ? value.replaceAll("\0", "").trim() : "";
const clipped = (value, limit) => text(value).slice(0, limit).toWellFormed();
function departments(team) {
  switch (text(team).toLowerCase().replace(/[^a-z]/g, "")) {
    case "police": case "sheriff": case "lawenforcement": return ["police"];
    case "fire": case "fireems": case "fireandems": case "firerescue": case "fireandrescue": case "firedepartment": return ["fire", "ems"];
    case "ems": case "medical": case "ambulance": return ["ems"];
    case "dot": case "departmentoftransportation": case "tow": return ["mechanic"];
    default: return [];
  }
}

// LocationZ increases southward on the ER:LC map. RoleCAD's positive Y points north.
function point(x, z) {
  if (Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) <= 20000 && Math.abs(z) <= 20000) {
    return { x, y: -z };
  }
}

function positions(players, duty) {
  const units = [];
  for (const player of players) {
    const digits = text(player?.Player).match(/:([1-9]\d{0,15})$/)?.[1];
    if (!digits || !player.Location) continue;
    const id = playerId(digits);
    if (!departments(player.Team).includes(duty[id]?.[2])) continue;
    const { LocationX, LocationZ, BuildingNumber, StreetName, PostalCode } = player.Location;
    const coords = point(LocationX, LocationZ);
    const location = clipped([BuildingNumber, StreetName, PostalCode].map(text).filter(Boolean).join(" "), 80);
    if (coords) units.push({ id, ...coords, location });
  }
  return units;
}

function readSeen(file) {
  try {
    const ids = JSON.parse(readFileSync(file, "utf8"));
    if (Array.isArray(ids) && ids.every((id) => typeof id === "string" && /^erlc:\d+:\d+$/.test(id))) {
      return new Set(ids);
    }
  } catch (error) {
    if (error.code === "ENOENT") return new Set();
  }
  throw new BridgeError("Cannot read the ER:LC checkpoint. Check the file and permissions.");
}

// Start one instance per private server. A scoped externalId also covers lost acknowledgements.
export function createBridge(env, file = ".rolecad-erlc.json") {
  const { ERLC_SERVER_KEY, ROLECAD_KEY, ERLC_POSITIONS } = env;
  if (!ERLC_SERVER_KEY || /\s/.test(ERLC_SERVER_KEY) || ERLC_SERVER_KEY.startsWith("rcad_")) throw new BridgeError("Set ERLC_SERVER_KEY.");
  if (env.ERLC_GLOBAL_KEY?.startsWith("rcad_")) throw new BridgeError("Check ERLC_GLOBAL_KEY.");
  if (!/^rcad_\S+$/.test(ROLECAD_KEY)) throw new BridgeError("Set ROLECAD_KEY.");
  const tracking = ERLC_POSITIONS === "true";
  const headers = { "server-key": ERLC_SERVER_KEY };
  if (env.ERLC_GLOBAL_KEY) headers.Authorization = env.ERLC_GLOBAL_KEY;
  const seen = readSeen(file);
  const pending = new Map();
  let duty = {};
  return async function poll() {
    const { data, wait } = await request("ER:LC", ERLC + (tracking ? "&Players=true" : ""), { headers });
    if (!Array.isArray(data.EmergencyCalls) || (tracking && !Array.isArray(data.Players))) {
      throw new BridgeError("Expected ER:LC v2 emergency calls and any requested player data.", Math.max(wait, 60));
    }
    const now = Math.floor(Date.now() / 1000);
    const expired = (id) => Number(id.split(":")[1]) < now - FRESH_SECONDS;
    for (const id of seen) if (expired(id)) seen.delete(id);
    for (const id of pending.keys()) if (expired(id)) pending.delete(id);
    let skipped = 0;
    for (const call of data.EmergencyCalls) {
      const { StartedAt, CallNumber, Team, Position, PositionDescriptor, Description } = call ?? {};
      if (!Number.isSafeInteger(StartedAt) || !Number.isSafeInteger(CallNumber) || CallNumber < 0 || StartedAt > now + 60) {
        skipped++;
        continue;
      }
      const externalId = `erlc:${StartedAt}:${CallNumber}`;
      if (expired(externalId) || seen.has(externalId)) continue;
      const targets = departments(Team);
      if (!targets.length) { skipped++; continue; }
      const coords = Array.isArray(Position) ? point(Position[0], Position[1]) : undefined;
      pending.set(externalId, {
        externalId, title: `ER:LC 911 #${CallNumber}`, body: clipped(Description, 2000),
        location: clipped(PositionDescriptor, 160), ...coords, targets, priority: 2,
      });
    }
    try {
      const beat = await send(ROLECAD_KEY, "heartbeat", {
        framework: "erlc", version: VERSION, players: data.CurrentPlayers,
        units: tracking ? positions(data.Players, duty) : [],
      });
      duty = beat.units ?? {};
      let sent = 0;
      // Leave headroom under RoleCAD's 60 calls/minute per community.
      for (const [externalId, call] of pending) {
        const ack = await send(ROLECAD_KEY, "call", call);
        if (!Number.isSafeInteger(ack.number)) throw new BridgeError("RoleCAD did not acknowledge a call.", 30);
        seen.add(externalId);
        pending.delete(externalId);
        try {
          writeFileSync(file + ".tmp", JSON.stringify([...seen]), { mode: 0o600, flush: true });
          renameSync(file + ".tmp", file);
        } catch {
          throw new BridgeError("Cannot save the ER:LC checkpoint. Check directory permissions.");
        }
        if (++sent === 8) break;
      }
      return { wait: Math.max(10, wait), sent, skipped };
    } catch (error) {
      if (error instanceof BridgeError && error.retrySeconds !== null) error.retrySeconds = Math.max(error.retrySeconds, wait);
      throw error;
    }
  };
}
