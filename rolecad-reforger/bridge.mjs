// RoleCAD 0.1.0 | GPL-3.0-only. The ZIP for each game includes this complete bridge.
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const framework = "reforger";

function makeCall(data, externalId) {
  const tow = data.kind === "tow";
  if ((!tow && data.kind !== "emergency") || typeof data.message !== "string" ||
      !data.message.trim() || typeof data.caller !== "string") return null;
  const call = {
    externalId,
    title: tow ? "Tow request" : "Emergency call",
    priority: tow ? 3 : 1,
    targets: tow ? ["mechanic"] : ["police", "ems", "fire"],
    body: data.message.trim().slice(0, 2000),
    caller: data.caller.slice(0, 80),
    location: typeof data.location === "string" ? data.location.slice(0, 120) : "",
  };
  if (Number.isFinite(data.x) && Number.isFinite(data.y)) {
    const coords = Math.round(data.x) + ", " + Math.round(data.y);
    call.location = [call.location, coords].filter(Boolean).join(" · ");
    if (Math.abs(data.x) <= 20000 && Math.abs(data.y) <= 20000) {
      call.x = data.x;
      call.y = data.y;
    }
  }
  return call;
}

// One bridge per private queue. Read only the plugin's bounded set of slots.
export function createBridge(queue, key, send = fetch) {
  let lastBeat = 0;
  async function post(action, payload) {
    const response = await send("https://rolecad.app/api/game/" + action, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    if (result.error || (action === "call" && !Number.isInteger(result.number))) throw new Error("Rejected");
    return result;
  }

  return async function tick() {
    const files = await readdir(queue);
    // Heartbeats are snapshots. Do not keep a stopped game server online.
    for (const name of ["heartbeat.json", ...files.filter(f => /^call-([0-9]|[1-5][0-9]|6[0-3])\.json$/.test(f))]) {
      if (name === "heartbeat.json" && !files.includes(name)) continue;
      const file = join(queue, name);
      const info = await lstat(file);
      if (!info.isFile() || info.size > 16384) continue;
      const age = Date.now() - info.mtimeMs;
      const beat = name === "heartbeat.json";
      if (beat && (age > 30000 || lastBeat === info.mtimeMs)) continue;
      const raw = await readFile(file, "utf8");
      let data;
      try { data = JSON.parse(raw); } catch {
        // A producer can still be writing this file. Never submit partial JSON.
        if (!beat && age > 300000) {
          await unlink(file);
          console.warn("RoleCAD: expired an incomplete call.");
        }
        continue;
      }
      if (data?.framework !== framework) continue;
      if (beat) {
        if (!Number.isInteger(data.players) || data.players < 0 || data.players > 4096) continue;
        await post("heartbeat", { framework, version: "0.1.0", players: data.players });
        if (!lastBeat) console.log("RoleCAD: server heartbeat accepted.");
        lastBeat = info.mtimeMs;
        continue;
      }

      // Identical after a lost response or restart. Reusing the slot generates a new ID.
      const id = createHash("sha256").update(name + ":" + info.mtimeMs + ":" + raw).digest("hex");
      const call = makeCall(data, framework + ":" + id);
      if (age > 300000 || !call) {
        console.warn("RoleCAD: dropped an expired or invalid call.");
      } else {
        if (!lastBeat) continue; // Confirm this key belongs to the right game first.
        const result = await post("call", call);
        console.log("RoleCAD: dispatch received call #" + result.number);
      }
      await unlink(file);
      return; // Stay under the call limit even after an outage.
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!/^rcad_[\w-]+$/.test(process.env.ROLECAD_KEY ?? "")) {
    console.error("Set ROLECAD_KEY in the bridge process environment.");
    process.exit(1);
  }
  const queue = process.argv[2] ?? "rolecad-" + framework + "-queue";
  const tick = createBridge(queue, process.env.ROLECAD_KEY);
  let delay = 1100;
  for (;;) {
    try {
      await tick();
      delay = 1100;
    } catch (error) {
      const reason = /^HTTP \d{3}$/.test(error.message) ? error.message : "check the queue and network";
      console.warn("RoleCAD: " + reason + ". Retrying.");
      delay = Math.min(delay * 2, 30000);
    }
    await sleep(delay);
  }
}
