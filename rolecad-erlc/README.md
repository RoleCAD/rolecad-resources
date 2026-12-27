# ER:LC dispatch bridge for RoleCAD

Version 0.1.0 · Beta · GPL-3.0-only

Bring 911 calls from **Emergency Response: Liberty County** into [RoleCAD Dispatch](https://rolecad.app/games/erlc). Run this third-party bridge on a computer you control, outside Roblox. The bridge only reads the ER:LC API. Dispatchers assign units and close calls in the browser. There is no client mod, in-game tablet or command sent back to Roblox.

[Feature list and data access](application.md) · [Privacy](https://rolecad.app/privacy) · [Terms](https://rolecad.app/terms)

## Before installing

- You own a private ER:LC server with the [paid API server pack](https://apidocs.erlc.gg/). Use **one running instance for one private server**, on your own host with a dedicated IP and a working clock. Use a separate directory for each installation.
- Install a current [Node.js 24 LTS](https://nodejs.org/) release. No packages, incoming ports or database are needed. Allow outbound HTTPS to `api.erlc.gg` and `rolecad.app`.
- Tell participants what you share with your dispatchers. Use fictional roleplay data only. Review any Discord webhook on the RoleCAD community before importing calls. It can forward descriptions and locations.
- Read the [ER:LC API rules](https://apidocs.erlc.gg/policies/aup) and [rate limits](https://apidocs.erlc.gg/rate-limits). Owner access without a global key is intended for the owner's own server. ER:LC classifies publicly distributed integrations as public applications. If you distribute or provide a service using the API, follow the [public application requirements](https://apidocs.erlc.gg/creating-public-applications), including registration, a current feature list, privacy policy and terms. Access on behalf of multiple servers requires a registered public application. Operators with their own registered application can set `ERLC_GLOBAL_KEY` privately in addition to the server key. No global key is bundled. Never ship yours.

## Connect a private server

1. On RoleCAD, create a community for **ER:LC**. Enable departments that will receive calls. As an administrator, create a server key under **Settings** and keep the one-time value private.
2. In your ER:LC private server, open **Settings**, search for **API key**, and copy the server key.
3. Extract the ZIP to a private, writable folder. Open a terminal there. Create a file named `.env` in a private editor. Fill both empty values and restrict the file to the service account (on Unix, `chmod 600 .env`). Never paste either key into a chat, a client script or a public issue.

```dotenv
ERLC_SERVER_KEY=
ROLECAD_KEY=
ERLC_POSITIONS=false
```

4. Run the bridge from that folder. Keep the process running while you play.

```sh
node --env-file=.env bridge.mjs
```

5. With players on the server, wait for the connected message. Check the heartbeat in RoleCAD Settings. During a private drill, send a fictional police call from the in-game phone. Check that one **ER:LC 911** entry reaches Dispatch with the expected description and location. Restart the bridge from the same directory and check that the call stays single.

**Call routing** maps Police and Sheriff to police, Fire and Fire/EMS to fire and EMS, EMS to medical, and DOT to mechanics. The bridge skips unrecognised teams instead of guessing who should see a call. It does not forward the caller's Roblox ID or the list of responding players. User-entered text may still contain personal details.

## Optional responder positions

By default the bridge does not request the player list. For a participating team, set `ERLC_POSITIONS=true` and restart. This lets the host read the ER:LC player list and locations. Only link members who agree to share their game position. Membership and department permissions stay under RoleCAD's control.

1. Give the member a department and rank in RoleCAD. As the operator, independently verify that the member controls the numeric Roblox user ID. Never rely on a display name or an unverified claim. Linking again can replace an existing link.
2. Have the member generate a six-character code under **Staff**. They should give it privately to the verified operator within ten minutes. Keep it out of Roblox chat.
3. In a separate private terminal, run the command below and enter the verified numeric ID, then the code. Both inputs are hidden. The link command reads no Roblox credentials.

```sh
node --env-file=.env bridge.mjs link
```

4. The member goes on duty in RoleCAD and joins the matching response team in ER:LC. Allow two polls for the position to appear. The bridge checks the previous heartbeat's on-duty list against the game team. RoleCAD checks current duty again before applying positions. End the shift in RoleCAD to stop updates. Turn off `ERLC_POSITIONS` and restart to disable tracking for everyone.

The link stores a namespaced Roblox ID. Position updates include that ID, game coordinates and any available street, building and postal labels. Player names, civilian positions and game permissions are excluded from these updates. The coordinate grid uses ER:LC X and inverted Z, with north up. It does not include game map artwork.

## Operation and troubleshooting

- The bridge polls [ER:LC API v2](https://apidocs.erlc.gg/api-reference/fetch-server-information) about every ten seconds and reports player count and bridge version to RoleCAD. It imports up to eight recent calls per poll. Calls older than five minutes are ignored to prevent old incidents from reopening. Long outages, bursts and short-lived events can cause missed calls.
- The local checkpoint `.rolecad-erlc.json` contains acknowledged call identifiers only. Keep it in the working directory across restarts. RoleCAD also recognises repeated calls by server, start time and call number. A new server key represents a new server. Stop the bridge before changing keys.
- Offline servers and transient failures trigger backoff. HTTP 429 pauses polling for at least the requested time. For a rejected key or a non-retryable HTTP error, check the selected community, API pack, key and [ER:LC error reference](https://apidocs.erlc.gg/error-codes) before restarting. Avoid automatic restart loops.
- When removing the integration, stop the process immediately, remove any scheduled startup, revoke the RoleCAD key and remove the private configuration. Rotate exposed credentials at their source.
- Run `node --test verify.mjs` to exercise local fixtures without contacting either service. These tests cover the protocol and retry behaviour. A live private-server drill is still needed before relying on this beta for a session.
