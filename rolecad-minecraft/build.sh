#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only
set -eu
cd "$(dirname "$0")"
work=$(mktemp -d "${TMPDIR:-/tmp}/rolecad-minecraft.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
api="$work/spigot-api.jar"
curl -fsSL --retry 2 -o "$api" 'https://hub.spigotmc.org/nexus/content/repositories/snapshots/org/spigotmc/spigot-api/1.21.4-R0.1-SNAPSHOT/spigot-api-1.21.4-R0.1-20250325.160956-56-shaded.jar'
digest=482755de06bafe125373acbc62df671cb7d980fbc4ef0dcddcc4f2436dcc082e
if command -v sha256sum >/dev/null; then
    echo "$digest  $api" | sha256sum -c -
else
    echo "$digest  $api" | shasum -a 256 -c -
fi
javac --release 21 -encoding UTF-8 -proc:none -cp "$api" -d "$work/classes" src/RoleCAD.java
cp plugin.yml config.yml LICENSE "$work/classes/"
jar --create --no-manifest --date=2026-01-01T00:00:00Z --file "$work/rolecad-minecraft.jar" -C "$work/classes" .
javac --release 21 -encoding UTF-8 -proc:none -cp "$work/rolecad-minecraft.jar:$api" -d "$work/tests" tests/Check.java
java -ea -cp "$work/tests:$work/rolecad-minecraft.jar:$api" app.rolecad.minecraft.Check "$work/rolecad-minecraft.jar"
cp "$work/rolecad-minecraft.jar" "${1:-rolecad-minecraft.jar}"
