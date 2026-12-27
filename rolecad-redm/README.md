# RoleCAD for RedM

Version 0.1.0 · Beta · GPL-3.0-only

Send a report to the sheriff and doctor from RedM. Dispatchers use [RoleCAD in their browser](https://rolecad.app/games/redm) to read the report, assign a responder and follow units on a coordinate grid. The resource uses OneSync. It works with standalone servers and has an optional VORP character mode.

## Server setup

1. Create a **RedM** community on RoleCAD. Under **Settings**, create a server key. Give responders a department and rank under **Staff**. Keep the key private.
2. Extract the archive so that the manifest is at `resources/rolecad-redm/fxmanifest.lua`. Allow outbound HTTPS to `rolecad.app`.
3. With OneSync enabled, add the following lines to your private `server.cfg`. Replace the value with the server key. Use **set** only. The replicated form `setr` and public form `sets` expose configuration.

```cfg
set rolecad_key "YOUR_SERVER_KEY"
ensure rolecad-redm
```

4. If you run VORP, you can insert these lines **before** `ensure rolecad-redm` to link a character instead of the entire game account.

```cfg
ensure vorp_core
set rolecad_vorp true
```

5. Restart the server. Look for `[RoleCAD] Connected.` after the first heartbeat and confirm the server in RoleCAD Settings. If the resource cannot start, check OneSync, the manifest location and the server key.

## A first dispatch

Open the **F8 console** in RedM. Enter commands without a leading slash. Replies appear in that console. Keep codes out of chat, screenshots and shared logs.

1. As a responder, generate a six-character code under **Staff** in RoleCAD. Enter `cadlink CODE` within ten minutes, substituting your code. Linking again replaces the previous game identity on your membership.
2. Use `cadduty on`. Move a short distance and check the unit marker in Dispatch after one or two five-second updates.
3. On a private test server, have a player enter `cad911 Rider injured near Valentine station`. Check the call number, message and coordinates in Dispatch. Any identified player can report a call. Reports go to police, EMS and fire.
4. Use `cadstatus enroute`, then `cadstatus onscene`. Other statuses are `available`, `busy`, `transport` and `break`. An on-duty responder can send `cadpanic` for emergency assistance.
5. Enter `cadduty off` and confirm that the marker disappears. Disconnecting or changing VORP character also requests the end of an active shift.

## Scope and data

- Standalone mode uses the server's Rockstar licence identifier. [VORP mode](https://docs.vorp-core.com/api-reference/core) adds the selected character ID and uses the character's name. Wait until character selection finishes before linking. Changing modes requires a fresh link.
- The server sends player count, version and active unit positions to RoleCAD. Commands use your game identity, display name, message and position as applicable. Coordinates come from the player ped on the server. A missing ped means a call can arrive without a marker. Explain this to participants and use fictional roleplay details only.
- RoleCAD manages ranks and permissions. This release has no job or database import, in-game tablet or map artwork. Use a single world per dispatch group. Separate routing buckets can occupy the same coordinates.
- Test on a private server before a session. The release scripts have automated fixture coverage. A live RedM session is still needed for in-game verification.
- To disconnect, stop `rolecad-redm`, remove its configuration and revoke the key in RoleCAD. Replace the key immediately if disclosed.
