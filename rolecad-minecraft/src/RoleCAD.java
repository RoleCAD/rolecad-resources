// SPDX-License-Identifier: GPL-3.0-only
package app.rolecad.minecraft;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.bukkit.Location;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

public final class RoleCAD extends JavaPlugin {
    private record Pending(UUID sender, CompletableFuture<HttpResponse<String>> response) {}

    private final Map<UUID, Long> nextCall = new HashMap<>();
    private final List<Pending> pending = new ArrayList<>();
    private HttpClient client;
    private String key;
    private boolean connected;
    private long nextHeartbeat;

    @Override public void onEnable() {
        saveDefaultConfig();
        key = System.getenv("ROLECAD_KEY");
        if (key == null || key.isBlank()) key = getConfig().getString("server-key", "");
        if (key == null || !key.matches("rcad_[a-zA-Z0-9_-]+")) {
            getLogger().severe("Set ROLECAD_KEY or server-key in plugins/RoleCAD/config.yml and restart.");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }
        client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER).build();
        getServer().getScheduler().runTaskTimer(this, this::tick, 1L, 5L);
    }

    @Override public void onDisable() {
        connected = false;
        if (client != null) client.shutdownNow();
        pending.clear();
        nextCall.clear();
    }

    // Only the HTTP client works off-thread. Bukkit state stays on the server thread.
    private void tick() {
        pending.removeIf(task -> {
            if (!task.response().isDone()) return false;
            finish(task);
            return true;
        });
        long now = System.currentTimeMillis();
        if (now < nextHeartbeat) return;
        nextHeartbeat = now + 15_000;
        nextCall.values().removeIf(until -> until <= now);
        post(null, heartbeat(getServer().getOnlinePlayers().size()));
    }

    private void post(UUID sender, JsonObject payload) {
        String action = sender == null ? "heartbeat" : "call";
        HttpRequest request = HttpRequest.newBuilder(URI.create("https://rolecad.app/api/game/" + action))
                .timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + key)
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString())).build();
        pending.add(new Pending(sender, client.sendAsync(request, HttpResponse.BodyHandlers.ofString())));
    }

    private void finish(Pending task) {
        String reply = "RoleCAD: delivery unconfirmed. Contact dispatch directly.";
        try {
            HttpResponse<String> response = task.response().join();
            if (response.statusCode() != 200) {
                getLogger().warning("RoleCAD HTTP " + response.statusCode() + ". Check the key and game selection.");
                if (task.sender() == null) connected = false;
            } else {
                JsonObject result = JsonParser.parseString(response.body()).getAsJsonObject();
                if (task.sender() == null) {
                    if (!result.has("latest")) throw new IllegalStateException();
                    if (!connected) getLogger().info("RoleCAD heartbeat accepted.");
                    connected = true;
                    return;
                }
                reply = "RoleCAD: dispatch received call #" + result.get("number").getAsInt() + ".";
            }
        } catch (RuntimeException error) {
            // Do not log request headers, player messages or the response body.
            getLogger().warning("RoleCAD connection failed or returned an invalid response.");
            if (task.sender() == null) connected = false;
        }
        if (task.sender() != null) {
            Player player = getServer().getPlayer(task.sender());
            if (player != null) player.sendMessage(reply);
        }
    }

    @Override public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            sender.sendMessage("Use this command in game.");
            return true;
        }
        String text = String.join(" ", args).trim();
        if (text.isEmpty() || text.length() > 800) return false;
        if (!connected || pending.size() >= 24) {
            player.sendMessage("RoleCAD: dispatch unavailable. Contact dispatch directly.");
            return true;
        }
        UUID id = player.getUniqueId();
        long now = System.currentTimeMillis();
        if (nextCall.getOrDefault(id, 0L) > now) {
            player.sendMessage("RoleCAD: wait before sending another call.");
            return true;
        }
        nextCall.put(id, now + 30_000);
        Location here = player.getLocation();
        post(id, call(command.getName().equals("cadtow"), player.getName(), text,
                player.getWorld().getName(), here.getBlockX(), here.getBlockY(), here.getBlockZ()));
        return true;
    }

    static JsonObject heartbeat(int players) {
        JsonObject beat = new JsonObject();
        beat.addProperty("framework", "minecraft");
        beat.addProperty("version", "0.1.0");
        beat.addProperty("players", players);
        return beat;
    }

    static JsonObject call(boolean tow, String name, String text, String world, int x, int y, int z) {
        JsonObject call = new JsonObject();
        call.addProperty("externalId", "minecraft:" + UUID.randomUUID());
        call.addProperty("title", tow ? "Tow request" : "Emergency call");
        call.addProperty("priority", tow ? 3 : 1);
        JsonArray targets = new JsonArray();
        if (tow) targets.add("mechanic");
        else {
            targets.add("police");
            targets.add("ems");
            targets.add("fire");
        }
        call.add("targets", targets);
        call.addProperty("caller", name);
        call.addProperty("body", text);
        String label = world.substring(0, Math.min(world.length(), 100));
        call.addProperty("location", label + " · X " + x + " Y " + y + " Z " + z);
        if (Math.abs((long) x) <= 20000 && Math.abs((long) z) <= 20000) {
            call.addProperty("x", x);
            call.addProperty("y", z);
        }
        return call;
    }
}
