// SPDX-License-Identifier: GPL-3.0-only
package app.rolecad.minecraft;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.util.Set;
import java.util.jar.JarFile;
import org.bukkit.plugin.PluginDescriptionFile;

public final class Check {
    public static void main(String[] args) throws Exception {
        JsonObject heartbeat = RoleCAD.heartbeat(7);
        try (JarFile jar = new JarFile(args[0])) {
            PluginDescriptionFile meta = new PluginDescriptionFile(jar.getInputStream(jar.getJarEntry("plugin.yml")));
            assert meta.getMain().equals(RoleCAD.class.getName());
            assert meta.getAPIVersion().equals("1.21.4");
            assert meta.getVersion().equals(heartbeat.get("version").getAsString());
            assert meta.getCommands().keySet().equals(Set.of("cad911", "cadtow"));
            assert jar.getJarEntry("config.yml") != null;
        }
        assert heartbeat.get("framework").getAsString().equals("minecraft");
        assert heartbeat.get("players").getAsInt() == 7;
        String message = "Fire near \"Depot\" — 南";
        JsonObject fire = RoleCAD.call(false, "Example", message, "overworld", 120, 55, -142);
        assert fire.get("x").getAsInt() == 120 && fire.get("y").getAsInt() == -142;
        assert fire.get("location").getAsString().equals("overworld · X 120 Y 55 Z -142");
        assert fire.get("priority").getAsInt() == 1;
        assert fire.get("targets").toString().equals("[\"police\",\"ems\",\"fire\"]");
        assert JsonParser.parseString(fire.toString()).getAsJsonObject().get("body").getAsString().equals(message);
        JsonObject tow = RoleCAD.call(true, "Example", "Stuck", "world", -23000000, 50, 0);
        assert tow.get("externalId").getAsString().matches("minecraft:[a-f0-9-]{36}");
        assert tow.get("priority").getAsInt() == 3 && tow.get("targets").toString().equals("[\"mechanic\"]");
        assert !tow.has("x") && !tow.has("y") && tow.get("location").getAsString().contains("-23000000");
        System.out.println("RoleCAD descriptor and payload checks passed.");
    }
}
