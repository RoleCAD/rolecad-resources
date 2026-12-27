# RoleCAD game resources

Connect your game server to [RoleCAD](https://rolecad.app/games) for browser dispatch, unit assignments and incident records. Each integration is independent. Download **one ZIP** for your game and follow the instructions in its folder. These are beta releases. Run a private drill before your first shift.

| Game and installation guide | Server requirements | What comes through | Download |
| --- | --- | --- | --- |
| [ER:LC on Roblox](rolecad-erlc/) | Private server API pack, own host, Node 24 | Emergency calls and optional positions of linked responders | [ER:LC ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-erlc.zip) |
| [RAGE:MP](rolecad-ragemp/) | Legacy JavaScript server only, platform support ended | Emergency and tow calls on the Los Santos map | [RAGE:MP ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-ragemp.zip) |
| [RedM](rolecad-redm/) | OneSync, optional VORP | Calls, duty, status, panic and on-duty positions | [RedM ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-redm.zip) |
| [BeamMP](rolecad-beammp/) | Lua plugin and Node 22+ | Emergency and tow calls with available vehicle coordinates | [BeamMP ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-beammp.zip) |
| [Garry’s Mod](rolecad-gmod/) | Server addon, authenticated Steam players | Calls, duty, status, panic and on-duty positions | [GMod ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-gmod.zip) |
| [Arma Reforger](rolecad-reforger/) | Workbench source integration for Life mods and Node 22+ | Server-side emergency and tow events | [Reforger source ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-reforger.zip) |
| [MTA:SA](rolecad-mta/) | Native accounts and fetchRemote | Calls, duty, status, panic and on-duty positions | [MTA ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-mta.zip) |
| [Minecraft Java](rolecad-minecraft/) | Paper or Spigot 1.21.4, Java 21 | Emergency and tow calls with world and block coordinates | [Minecraft ZIP with JAR](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-minecraft.zip) |
| [Project Zomboid](rolecad-zomboid/) | Multiplayer mod on server and clients, Node 24.2+ on host | Rescue requests with tile and floor | [Zomboid ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-zomboid.zip) |

For FiveM and FasterMP use [rolecad-fivem](https://github.com/RoleCAD/rolecad-fivem). For Emergency Hamburg, Flashing Lights and TruckersMP use [the browser guides](https://rolecad.app/games). They need no server files.

## First connection

1. Choose your game when creating the community. Use a separate community for each game world. Pick the departments that should receive reports.
2. In **Settings → Game server**, create a key for that server. Save it immediately. Only the server process or private bridge needs it. Never paste keys into client code, chat, logs or issues. Revoke exposed keys in Settings.
3. Install using the guide above. Check the heartbeat in Settings. Invite your team and grant ranks in Staff. Use the test call in the guide to confirm routing. RAGE:MP uses the Los Santos map. The other packages use a coordinate grid.
4. Inform participants before sending any data. Use fictional roleplay details only. RoleCAD accounts require age 16 or older. Check the [privacy notice](https://rolecad.app/privacy) and [terms](https://rolecad.app/terms).

These are independent community tools. Each operator is responsible for their host, permissions and any third-party API requirements. ER:LC is a self-hosted bridge for an individual server. Review the [public application rules](https://apidocs.erlc.gg/creating-public-applications) before distribution or multi-server use. RoleCAD supplies no ER:LC credentials.

## Verification and license

Each release includes SHA256SUMS. Download the file and your ZIP to the same folder and compare the checksum using `shasum -a 256 rolecad-redm.zip` or the equivalent for your game. See each folder for test coverage and limitations. The Minecraft build script compiles the JAR from source. All resources are released under [GPL-3.0-only](LICENSE).
