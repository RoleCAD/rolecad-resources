# RoleCAD for Minecraft Java · 0.1.0

A server plugin for [RoleCAD dispatch](https://rolecad.app/games/minecraft) targeting **Paper or Spigot 1.21.4** on Java 21. Players can call emergency services or request a tow in a city roleplay scenario. Dispatchers use a browser. Players need no client mod. Bedrock, Folia, Forge and Fabric are outside the scope of this build.

## Install

1. Create a Minecraft community on [RoleCAD](https://rolecad.app/signup). Under Settings, create a dedicated server key and save it privately when shown. Set up a mechanic department if your community takes tow calls.
2. Stop the Minecraft server. Copy only `rolecad-minecraft.jar` from the [release ZIP](https://github.com/RoleCAD/rolecad-resources/releases/download/v0.2.0/rolecad-minecraft.zip) into the server's `plugins/` directory.
3. Set `ROLECAD_KEY` in the server process environment using your hosting panel or service manager. Alternatively, start the server once to create `plugins/RoleCAD/config.yml`. With no key, the plugin disables itself. Stop the server, enter your key between the quotes after `server-key` in that private file, and restart. A nonempty environment variable takes precedence.
4. Allow outbound HTTPS to `rolecad.app`. Look for `RoleCAD heartbeat accepted.` in the server console and check the online player count in Settings.
5. On a private test server, join in game and run each command at least 30 seconds apart. Check the returned call number against Dispatch. A player with dispatch access should see the world name, XYZ block coordinates, message and caller.

| Command | Permission | Result |
| --- | --- | --- |
| `/cad911 Fire at the train station` | `rolecad.emergency` | Priority 1 call for police, EMS and fire |
| `/cadtow Stuck at the quarry` | `rolecad.tow` | Priority 3 call for mechanics |

Both permissions default to allowed for players. Use the server's permissions manager to restrict them. Console and command blocks cannot place calls. Each player can place one call per 30 seconds across both commands, with a maximum message length of 800 characters and any lower limit imposed by Minecraft.

## Operations and privacy

- Keep the server key out of chat, player files, screenshots, logs and Git. Restrict access to server files and install only trusted plugins. Revoke exposed keys in RoleCAD, replace the server setting and restart.
- A heartbeat sends the game, plugin version and online count approximately every 15 seconds. Only a submitted call sends the player's Minecraft name, in-game message, world and location. The plugin uses player UUIDs locally for cooldowns and delivery receipts. It does not import characters, track units continuously or include a terrain map.
- The HTTP client works asynchronously. The plugin waits for a successful heartbeat before enabling calls. HTTP 401 indicates a key problem. For HTTP 403 check the game selection. If delivery is unconfirmed, check Dispatch before sending another call. The plugin has no persistent queue or automatic call retries.

## Build and verify from source

Use a JDK 21 with `java`, `javac` and `jar` on your PATH, a POSIX shell, `curl` and either `sha256sum` or `shasum`. From this folder, run:

```sh
sh build.sh
```

The script downloads the pinned Spigot 1.21.4 API to a temporary directory, verifies its SHA-256, compiles the plugin, builds a JAR with fixed entry timestamps and checks the packaged descriptor, commands and JSON payloads. The build output is `rolecad-minecraft.jar`. The plugin uses the Gson already supplied by Minecraft. The API and test classes are excluded from the JAR.

This beta has passed the build and offline checks. The in-game path still needs verification on a running Minecraft server.

[Plugin descriptor reference](https://docs.papermc.io/paper/dev/plugin-yml/) · [Spigot scheduler](https://hub.spigotmc.org/javadocs/spigot/org/bukkit/scheduler/BukkitScheduler.html) · [GPL-3.0-only](LICENSE)
