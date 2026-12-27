# RoleCAD for ER:LC

[Website and setup](https://rolecad.app/games/erlc) · [Privacy policy](https://rolecad.app/privacy) · [Terms of use](https://rolecad.app/terms) · [Contact](mailto:hello@rolecad.app)

## Description

RoleCAD is a free browser dispatch and records system for roleplay communities. Its self-hosted bridge reads one private ER:LC server and routes emergency calls to the community’s dispatchers. Responders can optionally share their position while on duty.

## Features and access

- Read recent emergency calls and player count via the ER:LC v2 server endpoint. Route the call description and location to police, fire, EMS or roadside assistance. Match repeated deliveries by call number and start time.
- Assign units, update incident status and close incidents in RoleCAD. An optional community Discord webhook can forward incident details.
- With tracking enabled, read player data locally to match verified Roblox user IDs, teams and locations to linked on-duty responders. Send matching unit positions to RoleCAD. No full player roster is uploaded.
- The operator can disable tracking, stop the bridge and revoke access. The bridge issues no in-game commands, moderation actions or Roblox account changes.

## Deployment

The server operator keeps the server key on their host. RoleCAD does not distribute a shared global key. A registered operator can supply their own application key privately. Review the [public application requirements](https://apidocs.erlc.gg/creating-public-applications) and [API policies](https://apidocs.erlc.gg/policies/aup) before deployment.
