# RoleCAD for BeamMP · 0.1.0

A BeamMP 3.x server plugin that sends emergency calls and tow requests to the [RoleCAD dispatch desk](https://rolecad.app/games/beammp). Players use chat. Dispatchers use a browser. This beta has been tested with a simulated BeamMP runtime and a mock HTTP service. Verify it on a private game server before a session.

## Install on the server

1. Create a BeamMP community in RoleCAD. Under Settings, create a dedicated server key. Save it privately when shown. Choose a community with a mechanic department for tow calls.
2. Extract the complete `rolecad-beammp` folder into `Resources/Server` alongside your other server plugins. Check that `Resources/Server/rolecad-beammp/rolecad.lua` exists. Start or restart BeamMP. The plugin creates `rolecad-beammp-queue` in the BeamMP working directory.
3. Install Node.js 22 or newer on the host. Configure `ROLECAD_KEY` in the **bridge process environment only** using your service manager. Keep it out of Lua, client resources, shell history, screenshots and Git. No npm install is required.
4. From the BeamMP working directory, start one bridge and keep it running alongside the game server.

```sh
node Resources/Server/rolecad-beammp/bridge.mjs
```

With a different resource path, point Node at the extracted bridge. To run it from another working directory, supply the absolute path of the existing queue as its first argument. The bridge needs read and delete access to the private queue and outbound HTTPS to `rolecad.app`. No incoming port is needed.

## Check the connection

Look for `RoleCAD: server heartbeat accepted.` in the bridge log. Check the online player count under Settings. Join with a single spawned vehicle, open Dispatch and try these commands at least 30 seconds apart.

| In-game chat | Expected result |
| --- | --- |
| `/911 Two-car crash at the south tunnel` | Priority 1 call for police, EMS and fire |
| `/tow Broken axle at the docks` | Priority 3 call for mechanics |

The player sees a queue receipt. Confirm delivery by checking the call number in the bridge log and the dispatch desk. The plugin suppresses normal chat broadcast of these commands. Other plugins or the game server may log them. Reserve both command names or change conflicting plugins.

## Data and limits

- Only calls send the player's display name, message and available vehicle coordinates. The plugin uses the single owned vehicle's last reported position. For zero or several vehicles or missing position data it omits coordinates. Include the location in the message. There is no continuous tracking, tablet or character import.
- Every 15 seconds the plugin reports the player count, game and resource version. A stopped server's heartbeat is ignored after 30 seconds.
- One call per player per 30 seconds, up to 800 bytes each. The private queue holds 64 pending calls. Network failures trigger retries with the same call ID. The bridge deletes delivered calls and discards undelivered calls older than five minutes when processing resumes. Pending data remains on disk while the bridge is stopped. Restrict queue access to the server and bridge.
- On HTTP 401 check the server key. Check the community's game on HTTP 403. If the key is exposed, revoke it, create a replacement and restart the bridge. Do not reuse a queue for another community.

[BeamMP server manual](https://docs.beammp.com/server/manual/) · [Lua API](https://docs.beammp.com/scripting/server/latest-server-reference/) · [GPL-3.0-only](LICENSE)
