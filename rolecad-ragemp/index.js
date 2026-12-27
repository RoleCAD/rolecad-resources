// SPDX-License-Identifier: GPL-3.0-only
// RAGE:MP loads server packages with CommonJS.
/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
const https = require("https");
const crypto = require("crypto");
const key = process.env.ROLECAD_KEY;
const cooldown = new WeakMap();

// The destination is fixed and redirects are never followed.
function send(action, payload) {
  return new Promise((resolve, reject) => {
    const req = https.request("https://rolecad.app/api/game/" + action, {
      method: "POST",
      headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    }, res => {
      let body = "";
      res.setEncoding("utf8");
      res.on("error", reject);
      res.on("aborted", () => reject(new Error("Connection interrupted")));
      res.on("data", chunk => {
        body += chunk;
        if (body.length > 16384) req.destroy(new Error("Oversized response"));
      });
      res.on("end", () => {
        if (res.statusCode !== 200) return reject(new Error("Request rejected"));
        try { resolve(JSON.parse(body)); } catch (error) { reject(error); }
      });
    });
    req.on("error", reject);
    const timeout = setTimeout(() => req.destroy(new Error("Timeout")), 8000);
    req.on("close", () => clearTimeout(timeout));
    req.end(JSON.stringify(payload));
  });
}

function install() {
  let online = false;
  async function heartbeat() {
    try {
      const result = await send("heartbeat", { framework: "ragemp", version: "0.1.0", players: mp.players.length });
      if (!result.latest) throw new Error("Missing acknowledgement");
      if (!online) console.log("[RoleCAD] Connected.");
      online = true;
    } catch {
      console.warn("[RoleCAD] Heartbeat failed. Check the server key, game and HTTPS access.");
      online = false;
    }
    setTimeout(heartbeat, online ? 15000 : 60000);
  }
  heartbeat();

  function register(command, title, priority, targets) {
    mp.events.addCommand(command, async (player, fullText) => {
      const body = typeof fullText === "string" ? fullText.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 500) : "";
      if (!body) return player.outputChatBox("Usage: /" + command + " <description>");
      if (Date.now() < (cooldown.get(player) || 0)) return player.outputChatBox("RoleCAD: wait 30 seconds between calls.");
      const { x, y, z } = player.position;
      if (![x, y, z].every(Number.isFinite) || Math.abs(x) > 20000 || Math.abs(y) > 20000) {
        return player.outputChatBox("RoleCAD: unavailable position. Contact dispatch directly.");
      }
      cooldown.set(player, Date.now() + 30000);
      const payload = {
        externalId: "ragemp:" + crypto.randomBytes(16).toString("hex"),
        title, priority, targets, body, x, y,
        location: "X " + Math.round(x) + " Y " + Math.round(y) + " Z " + Math.round(z) + " · Dimension " + player.dimension,
      };
      let reply = "RoleCAD: no confirmation. Check with dispatch before resending.";
      try {
        const result = await send("call", payload);
        if (Number.isSafeInteger(result.number)) reply = "RoleCAD: call #" + result.number + " received.";
      } catch {
        // A dropped reply does not tell us whether dispatch received the call.
      }
      if (mp.players.exists(player)) player.outputChatBox(reply);
    });
  }
  register("cad911", "RAGE:MP 911", 1, ["police", "ems", "fire"]);
  register("cadtow", "RAGE:MP Tow", 3, ["mechanic"]);
}

if (/^rcad_[a-zA-Z0-9_-]+$/.test(key)) install();
else console.warn("[RoleCAD] Set ROLECAD_KEY in the server process environment and restart.");
