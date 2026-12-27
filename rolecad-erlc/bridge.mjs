// SPDX-License-Identifier: GPL-3.0-only
import { createInterface } from "node:readline/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { BridgeError, createBridge, link } from "./erlc.mjs";

async function run() {
  if (process.argv[2] === "link") {
    if (!process.stdin.isTTY) throw new BridgeError("Use a private terminal for linking.");
    // No output stream: do not echo the one-time code or put it in shell history.
    const input = createInterface({ input: process.stdin, terminal: true });
    try {
      process.stdout.write("Verified Roblox user ID (hidden): ");
      const id = (await input.question("")).trim();
      process.stdout.write("\nRoleCAD link code (six characters, hidden): ");
      const code = (await input.question("")).trim();
      process.stdout.write("\n");
      await link(process.env.ROLECAD_KEY, id, code);
      console.log("Linked. Start duty on the RoleCAD website.");
    } finally {
      input.close();
    }
    return;
  }
  if (process.argv.length > 2) throw new BridgeError("Usage: node --env-file=.env bridge.mjs [link]");
  const poll = createBridge(process.env);
  let backoff = 10;
  let connected = false;
  while (true) {
    let delay;
    try {
      const { sent, skipped, wait } = await poll();
      if (!connected) console.log("ER:LC connected to RoleCAD.");
      if (sent) console.log(`Acknowledged ${sent} emergency call(s).`);
      if (skipped) console.warn(`Skipped ${skipped} malformed or unsupported call(s).`);
      connected = true;
      backoff = 10;
      delay = wait;
    } catch (error) {
      if (!(error instanceof BridgeError) || error.retrySeconds === null) throw error;
      connected = false;
      delay = Math.max(error.retrySeconds, backoff);
      backoff = Math.min(300, backoff * 2);
      console.warn(`${error.message} Retrying in ${delay}s.`);
    }
    // A long Retry-After must never overflow the Node.js timer into an immediate retry.
    while (delay > 0) {
      const seconds = Math.min(delay, 86400);
      await sleep(seconds * 1000);
      delay -= seconds;
    }
  }
}

run().catch((error) => {
  console.error(error instanceof BridgeError ? error.message : "Bridge stopped unexpectedly. Check runtime and configuration.");
  process.exitCode = 1;
});
