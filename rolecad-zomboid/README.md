# RoleCAD rescue calls for Project Zomboid

Version 0.1.0 · Beta · GPL-3.0-only

A survivor right-clicks the world and chooses **RoleCAD - Request rescue at my position**. The dedicated server takes the survivor's tile and floor and queues a priority-one call. Dispatchers use [RoleCAD in their browser](https://rolecad.app/games/zomboid) to assign police, medical or fire units. The request uses the survivor's current tile even if they clicked a distant building.

## What goes where

| Component | Install on | Purpose |
| --- | --- | --- |
| `RoleCAD/` | Dedicated server and every player’s computer | Multiplayer Lua mod with a context menu and a server-side event handler |
| `bridge.mjs` | Server host only | Reads the server's rescue queue and sends it to RoleCAD through HTTPS |
| `.env` | Private directory on the server host only | Holds the RoleCAD key and path to the server's queue |

Use one dedicated server per game cache directory and one bridge per server. The game server needs write access to its own mod storage. The bridge needs read access to that directory, outbound HTTPS to `rolecad.app` and an up-to-date Node.js 24 LTS release (at least 24.2). No package installation, Java loader, database or incoming port is required.

## Enable the mod

1. On RoleCAD, create a **Project Zomboid** community, enable the receiving departments and create a server key under **Settings**.
2. With the server stopped, copy **only** the `RoleCAD/` mod directory to the server account’s `Zomboid/mods/` directory and the same location on each client. Keep the directory structure intact. Build 42 uses `Zomboid/mods/RoleCAD/42/mod.info`. A classic `RoleCAD/mod.info` is included for older installations. Use a current multiplayer build. This is a manual install without a Workshop item.
3. Enable **RoleCAD Emergency Calls** in the multiplayer mod list. The mod ID is `RoleCAD`. If editing the server profile by hand, back it up and append to the existing `Mods=` list in the format used by your build. A single-mod Build 42 profile typically has `Mods=\RoleCAD`. The classic format is `Mods=RoleCAD`. Preserve the existing mod order. There is no Workshop ID to add.
4. Restart and join the server. Confirm that the context menu option appears on a living character. On the host, locate the **server's** `rolecad-zomboid.txt` and verify that it refreshes roughly every ten seconds during play. The directory can vary with the build and the server's cache configuration.

| Game API | Usual queue directory under the server account |
| --- | --- |
| Build 42.23 and newer with ModStorage | `Zomboid/mod_storage/RoleCAD/` |
| Older builds with [getFileWriter](https://projectzomboid.com/modding/zombie/Lua/LuaManager.GlobalObject.html) | `Zomboid/Lua/` |

## Start the bridge

Keep `bridge.mjs` in a private host directory outside the game, mod and player download folders. In that directory create a file named `.env` containing the two settings below. Enter your key after the equals sign and replace the example path with the absolute directory containing the server's queue file. Protect this file so only the bridge operator and process can read it.

```dotenv
ROLECAD_KEY=
ZOMBOID_LUA_DIR="/srv/pz/Zomboid/mod_storage/RoleCAD"
```

From that directory run the following command and keep the process running during play.

```sh
node --env-file=.env bridge.mjs
```

Check for `Project Zomboid connected to RoleCAD.` and refresh the community's server settings. If no current snapshot is found, check the selected server profile, folder permissions and clock. The bridge ignores incomplete snapshots and files with a timestamp older than 35 seconds. A paused or empty server can stop sending updates.

## Test a rescue

On a private multiplayer server, stand at a known tile, right-click and choose **RoleCAD - Request rescue at my position**. Check for an acknowledgement in the bridge log and one **Survivor requesting rescue** entry in Dispatch. Compare the tile and floor in the location with the character's position. The coordinate grid reverses the game's Y axis so north is up. A dispatcher can add approach directions and assign a crew in the browser.

The menu sends a request. Only the dispatcher can confirm receipt in RoleCAD. This beta has no automatic player links, continuous tracking, map artwork or in-game replies. The Lua and bridge have run together against simulated game events and HTTP responses. The private drill checks your actual build, installed mods and host configuration.

## Delivery and privacy

- Tell players what a rescue request shares. RoleCAD receives the tile, floor, event identifier, server player count and connector version. The server ignores client-supplied locations, names and messages. Its temporary player ID is used locally for a one-minute cooldown.
- The queue holds the 20 most recent requests for up to three minutes while the server is running. It refreshes on each accepted request and periodically during play. The last file can remain on disk when the server stops. Restarts, busy periods and longer outages can lose requests.
- The bridge polls every five seconds when healthy and backs off after failures. It acknowledges up to four calls per poll. A retry uses the same ID under the same server key. No roleplay data or keys are printed in the bridge log.
- To disconnect, stop the bridge, revoke its key in RoleCAD and disable the mod on server and clients. Remove the private configuration. Replace a disclosed key immediately.
