# RoleCAD for Arma Reforger · 0.1.0

Enforce Script source for authors of a Life scenario using `SCR_BaseGameMode`. Connect the scenario's existing emergency and tow actions to [RoleCAD dispatch](https://rolecad.app/games/reforger). Requires Reforger Tools / Workbench, access to the scenario source and a Node.js 22+ process on the dedicated host. This beta ships as source. There is no prebuilt Workshop mod, chat command or phone UI. The bridge was tested with JSON fixtures. Compilation and an in-game session still need verification in Workbench.

## Integrate in Workbench

1. Copy `Scripts/Game/RoleCAD_GameModeComponent.c` into your addon's `Scripts/Game` folder. Compile scripts, then add one `RoleCAD_GameModeComponent` to the scenario's `SCR_BaseGameMode` entity in World Editor. Save the scenario.
2. Use your existing **server-side** call handlers. Validate the action and derive the sender's player ID on the server from the authenticated connection. Never trust a player ID supplied by the client. Call the appropriate function once per request. For example, in the emergency handler with a verified `playerId` and validated `message`:

```c
bool queued = RoleCAD.Emergency(playerId, message, "Montignac");
```

In the mechanic handler:

```c
bool queued = RoleCAD.Tow(playerId, message);
```

The optional third parameter is the location label. Both functions return `true` when written to the local queue. A `false` result means the call could not be queued, for example because the player lacks an active controlled entity, sent a recent call, or the queue is full. Show this outcome in your UI. The bridge log confirms remote receipt.

3. Build and deploy the updated addon through your existing scenario workflow. Run the server with a writable profile. Once game mode starts, check that `$profile:rolecad-reforger-queue/heartbeat.json` exists. Find the corresponding physical directory on the host.

## Connect the host

1. Create an Arma Reforger community in RoleCAD with the departments your scenario uses. Under Settings, create a dedicated server key. Configure it as `ROLECAD_KEY` in the bridge process environment using your service manager. Keep the key and bridge outside the mod, Workshop, logs, command line and version control.
2. Start a single bridge per server with the path to its private queue. For example, from the extracted download directory on a host where the queue is under `/srv/reforger/profile`:

```sh
node bridge.mjs /srv/reforger/profile/rolecad-reforger-queue
```

No npm install or inbound port is required. Allow outbound HTTPS to `rolecad.app`. Grant the bridge read and delete access to the queue. Restrict it to the game server and bridge. A heartbeat every 15 seconds sends the player count, game and version. Check for `RoleCAD: server heartbeat accepted.` and verify the player count in Settings.

3. In a private test session, trigger the emergency action, wait at least 30 seconds, then trigger a tow. Verify the call numbers in the bridge log and in Dispatch. Emergencies go to police, EMS and fire at priority 1. Tow calls go to mechanics at priority 3.

## Data and limits

Calls send the player's display name, message (up to 800 characters), optional location (up to 120) and the controlled entity's horizontal X/Z coordinates. The coordinates appear in the location text even outside the CAD coordinate range. There is no continuous tracking, character import, terrain overlay or in-game tablet.

Each player can queue one request every 30 seconds. The private queue holds 64 calls. The bridge retries failed requests using the same call ID, removes delivered calls and discards undelivered calls older than five minutes when processing resumes. Pending data remains on disk while the bridge is stopped. Do not share queues across communities. Check the key on HTTP 401 and the game selection on HTTP 403. Revoke exposed keys in RoleCAD and restart the bridge with a replacement.

[Game mode components](https://community.bistudio.com/wikidata/external-data/arma-reforger/ArmaReforgerScriptAPIPublic/interfaceSCR__BaseGameModeComponent.html) · [Player manager](https://community.bistudio.com/wikidata/external-data/arma-reforger/ArmaReforgerScriptAPIPublic/interfacePlayerManager.html) · [Serialization](https://community.bistudio.com/wiki/Arma_Reforger%3ASerialisation) · [GPL-3.0-only](LICENSE)
