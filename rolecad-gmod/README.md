# RoleCAD for Garry's Mod

Version 0.1.0 · Beta · GPL-3.0-only

Give PoliceRP or DarkRP dispatchers a [browser-based call board](https://rolecad.app/games/gmod). Players report an incident through the developer console. Dispatchers see the map name and coordinates and can assign on-duty responders. The server addon uses the standard Garry's Mod Lua API. It needs no Workshop collection or client download.

## Install on the dedicated server

1. Select **Garry’s Mod** when creating the RoleCAD community. Create a server key under **Settings**. Assign responders to a department and rank under **Staff**.
2. Extract the addon so that `garrysmod/addons/rolecad-gmod/lua/autorun/server/rolecad.lua` exists.
3. Create `garrysmod/data/rolecad_key.txt` on the **server**. Put only your RoleCAD key in it, without quotes or commands. Restrict access to the server operator and process. Keep this file out of Workshop files, FastDL, repositories and client downloads. Install only trusted server addons, as they share access to the server's data directory.
4. Allow outbound HTTPS to `rolecad.app`. Restart the server with HTTP enabled. Join as a Steam-authenticated player, wait for `[RoleCAD] Connected.` in the server console and check RoleCAD Settings. [Garry's Mod pauses timers](https://wiki.facepunch.com/gmod/timer.Create) when an empty server hibernates. A hibernating server can appear offline until a player joins.

## Run a test patrol

Use the **developer console**, with no slash. Enable it in the game's advanced keyboard options if needed. Do not send codes in chat, post console screenshots or share command history.

1. Open **Staff** on RoleCAD and generate a six-character link code. Type `cadlink CODE` with that code within ten minutes. The addon uses your server-verified SteamID64. Bots and unauthenticated players cannot use these commands.
2. Enter `cadduty on`. Move and check your marker on the Dispatch coordinate grid after about five to ten seconds.
3. In a private drill, have a second player type `cad911 Smoke above the town hall`. Confirm that the reported number, message and map name match Dispatch. Authenticated civilians can make calls without linking. Reports go to police, EMS and fire.
4. Use `cadstatus enroute` and `cadstatus onscene`. The other options are `available`, `busy`, `transport` and `break`. Use `cadpanic` for an on-duty distress alarm.
5. Enter `cadduty off` and confirm removal from the board. Disconnecting also requests the end of an active shift.

## Scope and data

- Account links follow SteamID64 across character and job changes. Linking again replaces the previous game identity on that membership. RoleCAD controls ranks. DarkRP jobs, salaries and databases are untouched.
- The addon sends the player count, version and active unit positions to RoleCAD. Commands use your game identity, current display name, message and location as applicable. Locations use the map name and Source X/Y coordinates. Separate floors overlap. Keep servers running different maps in separate communities.
- Explain the transfer to participants and only enter fictional roleplay details. This beta provides no in-game tablet or map imagery. Automated tests run the Lua with simulated server APIs. Verify the flow in a live game before a session.
- To uninstall, stop the server, remove the addon and key file and revoke its key in RoleCAD. Replace the key immediately if disclosed.
