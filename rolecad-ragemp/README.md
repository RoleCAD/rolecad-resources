# RoleCAD for RAGE:MP

Version 0.1.0 · Legacy beta · GPL-3.0-only

For an existing, permitted RAGE Multiplayer JavaScript environment. The platform announced [end of support for 31 August 2026](https://rage.mp/forums/topic/26561-long-term-eco-system-integration-pt-ii-final-outreach-cd/) and asked server owners to migrate. This package contains only the RoleCAD adapter. It cannot restore platform services. For a migration to FiveM, use [the FiveM resource](https://github.com/RoleCAD/rolecad-fivem).

## Setup

1. Choose [RAGE:MP in RoleCAD](https://rolecad.app/games/ragemp). Enable police, medical, fire and roadside assistance as needed. Create one key for the server in **Settings → Game server**.
2. Install the folder as `packages/rolecad-ragemp/index.js` on the server. Keep it out of `client_packages`. The built-in JavaScript runtime must support CommonJS, HTTPS and crypto. No client mod or npm install is required.
3. Set `ROLECAD_KEY` privately in the server process environment. Never put it in code, chat or a client download. Allow outbound HTTPS to rolecad.app. Ensure your game mode leaves `cad911` and `cadtow` free. Restart the server. Check for the connected message and a recent heartbeat in RoleCAD.
4. In a private drill, send `/cad911 Test collision`. Check the returned number, the emergency departments and the Los Santos map marker. After 30 seconds try `/cadtow Test breakdown` and check roadside assistance. If there is no confirmation, ask dispatch before resending.

## Scope

Inform players before enabling the commands. Use fictional details only. Every 15 seconds the server sends the package version and player count. On request it sends a random report ID, type, up to 500 characters of description, server-side position and dimension. The package sends no player names, account IDs or continuous tracking data. Dimensions share one map. Custom worlds may not align with Los Santos. No tablet, account linking or character import. To disconnect, stop the package and revoke the key.

Run `node --test verify.mjs` with Node.js 24 to simulate the server API and HTTPS exchange. A live RAGE:MP client and server have not been verified.
