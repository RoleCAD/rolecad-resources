# RoleCAD for Multi Theft Auto: San Andreas

Version 0.1.0 · Beta · GPL-3.0-only

Report an incident from MTA:SA and send units to a named San Andreas zone using [RoleCAD in the browser](https://rolecad.app/games/mta). The resource runs entirely on the server. It uses native MTA accounts, so players must be signed in to an MTA server account. A custom roleplay login alone does not establish that identity.

## Server setup

1. Create a community for **MTA:SA** on RoleCAD. Create a server key under **Settings** and give each responder a department and rank under **Staff**.
2. On a current MTA:SA server, extract the archive to `mods/deathmatch/resources/rolecad-mta/`. The directory must directly contain `meta.xml`. Allow outbound HTTPS to `rolecad.app`.
3. In that directory create a private `rolecad_key.txt` containing two lines. Replace the first line with the server key. Use a unique tag on the second line for each independent account database in the community. The tag accepts 1–24 letters, digits or hyphens.

```text
YOUR_SERVER_KEY
west
```

Keep the tag stable across restarts. If you replace an account database and reuse numeric IDs, choose a **new tag** and relink players. Never list the key file in `meta.xml` or include it in client downloads or public archives. Use only trusted server resources, since they may read files on the server.

4. In the **server console**, refresh the resources and grant the [specific HTTP permission](https://wiki.multitheftauto.com/wiki/Server_Commands#aclrequest) requested in the manifest.

```text
refresh
aclrequest list rolecad-mta
aclrequest allow rolecad-mta function.fetchRemote
start rolecad-mta
```

5. Check for `[RoleCAD] Connected.` in the server log and refresh RoleCAD Settings. If the resource was already running before a configuration change, use `restart rolecad-mta`. For automatic startup, add `<resource src="rolecad-mta" startup="1" protected="0" />` inside the server configuration in `mtaserver.conf`.

## Verify with two signed-in players

Use the **F8 console**, with no slash. Replies go to the requesting player's console. Keep link codes out of chat, screenshots and shared logs.

1. As a responder, generate a six-character code under **Staff** on RoleCAD. Enter `cadlink CODE` with that code within ten minutes. Linking again replaces the previous game identity for your membership.
2. Enter `cadduty on`. Move and check the Dispatch coordinate grid after one or two five-second updates.
3. During a private drill, ask the second player to run `cad911 Collision outside the stadium`. Confirm that the number, message and zone appear in Dispatch. Signed-in civilians can call without linking. Reports go to police, EMS and fire.
4. Run `cadstatus enroute`, then `cadstatus onscene`. Other statuses are `available`, `busy`, `transport` and `break`. An on-duty responder can use `cadpanic` to raise a distress alarm.
5. Enter `cadduty off` and confirm removal from the board. Logging out of MTA or disconnecting also requests the end of an active shift.

## Scope and data

The resource sends its version, player count and active unit positions to RoleCAD. Commands use your tagged numeric MTA account ID, player name, message and position as applicable. It never uses the player's hardware serial. Explain this to participants and only enter fictional roleplay details.

Zones come from [getZoneName](https://wiki.multitheftauto.com/wiki/GetZoneName). Different dimensions and interiors can overlap on the X/Y grid. RoleCAD manages department permissions. This beta has no gamemode database import, in-game tablet or street map. The release scripts are tested with simulated MTA APIs. Verify them in a live session before a patrol.

To disconnect, stop `rolecad-mta`, disable its automatic startup, revoke its RoleCAD key and remove the private key file. Replace the key immediately if disclosed.
