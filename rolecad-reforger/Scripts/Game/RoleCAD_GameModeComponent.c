// RoleCAD for Arma Reforger 0.1.0 | GPL-3.0-only
// Attach once to the Life game mode. The bridge keeps the key outside the mod.
[ComponentEditorProps(category: "GameScripted/GameMode/Components", description: "RoleCAD server heartbeat and call queue")]
class RoleCAD_GameModeComponentClass : SCR_BaseGameModeComponentClass
{
}

class RoleCAD_GameModeComponent : SCR_BaseGameModeComponent
{
    override void OnGameModeStart()
    {
        if (!Replication.IsServer())
            return;

        FileIO.MakeDirectory(RoleCAD.DIRECTORY);
        RoleCAD.Heartbeat();
        GetGame().GetCallqueue().CallLater(RoleCAD.Heartbeat, 15000, true);
    }

    override void OnPlayerDisconnected(int playerId, KickCauseCode cause, int timeout)
    {
        RoleCAD.Forget(playerId);
    }

    override void OnGameEnd()
    {
        if (Replication.IsServer())
            GetGame().GetCallqueue().Remove(RoleCAD.Heartbeat);
    }
}

class RoleCAD
{
    static const string DIRECTORY = "$profile:rolecad-reforger-queue";
    protected static ref map<int, int> s_mNextCall = new map<int, int>();

    static void Heartbeat()
    {
        if (!Replication.IsServer())
            return;

        SCR_JsonSaveContext json = new SCR_JsonSaveContext();
        json.WriteValue("framework", "reforger");
        json.WriteValue("players", GetGame().GetPlayerManager().GetPlayerCount());
        if (!json.SaveToFile(DIRECTORY + "/heartbeat.json"))
            Print("[RoleCAD] Cannot write heartbeat. Check server profile permissions.", LogLevel.ERROR);
    }

    static void Forget(int playerId)
    {
        s_mNextCall.Remove(playerId);
    }

    // Invoke from existing server handlers after authenticating the sender.
    static bool Emergency(int playerId, string message, string location = "")
    {
        return QueueCall(playerId, "emergency", message, location);
    }

    static bool Tow(int playerId, string message, string location = "")
    {
        return QueueCall(playerId, "tow", message, location);
    }

    protected static bool QueueCall(int playerId, string kind, string message, string location)
    {
        if (!Replication.IsServer() || message.Trim().IsEmpty() || message.Length() > 800 || location.Length() > 120)
            return false;

        int now = System.GetUnixTime();
        int nextCall;
        if (s_mNextCall.Find(playerId, nextCall) && nextCall > now)
            return false;

        PlayerManager players = GetGame().GetPlayerManager();
        IEntity actor = players.GetPlayerControlledEntity(playerId);
        if (!actor)
            return false;

        s_mNextCall.Set(playerId, now + 30);
        vector coords = actor.GetOrigin();
        SCR_JsonSaveContext json = new SCR_JsonSaveContext();
        json.WriteValue("framework", "reforger");
        json.WriteValue("kind", kind);
        json.WriteValue("message", message);
        json.WriteValue("caller", players.GetPlayerName(playerId));
        json.WriteValue("location", location);
        json.WriteValue("x", coords[0]);
        json.WriteValue("y", coords[2]);

        for (int slot = 0; slot < 64; slot++)
        {
            string file = string.Format("%1/call-%2.json", DIRECTORY, slot);
            if (!FileIO.FileExists(file))
                return json.SaveToFile(file);
        }
        return false;
    }
}
