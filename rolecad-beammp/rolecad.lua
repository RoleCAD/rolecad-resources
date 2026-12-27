-- RoleCAD for BeamMP 0.1.0 | GPL-3.0-only
-- Server plugin. The local Node bridge owns the key and sends HTTPS requests.
local folder = "rolecad-beammp-queue/"
local nextCall = {}

local function save(name, value)
    local file = io.open(folder .. name, "w")
    if not file then return false end
    local ok = file:write(Util.JsonEncode(value))
    return file:close() and ok ~= nil
end

function RoleCADHeartbeat()
    if not save("heartbeat.json", { framework = "beammp", players = MP.GetPlayerCount() }) then
        print("[RoleCAD] Cannot write heartbeat. Check server directory permissions.")
    end
end

local function position(pid)
    -- Vehicle ownership alone does not tell us which of several vehicles is occupied.
    local cars = MP.GetPlayerVehicles(pid)
    local vid = next(cars)
    if not vid or next(cars, vid) then return end
    local packet, err = MP.GetPositionRaw(pid, vid)
    if packet and (not err or err == "") then
        local pos = packet.pos
        if pos and type(pos[1]) == "number" and type(pos[2]) == "number" then
            return pos[1], pos[2]
        end
    end
end

function RoleCADChat(pid, name, message)
    local command, detail = message:match("^(%S+)%s*(.-)%s*$")
    if command ~= "/911" and command ~= "/tow" then return 0 end
    if detail == "" or #detail > 800 then
        MP.SendChatMessage(pid, "RoleCAD: " .. command .. " <location and details, up to 800 bytes>")
        return 1
    end
    local now = os.time()
    if nextCall[pid] and nextCall[pid] > now then
        MP.SendChatMessage(pid, "RoleCAD: wait before sending another call.")
        return 1
    end
    nextCall[pid] = now + 30
    local x, y = position(pid)
    for slot = 0, 63 do
        local file = "call-" .. slot .. ".json"
        if not FS.Exists(folder .. file) then
            if save(file, {
                framework = "beammp", kind = command == "/tow" and "tow" or "emergency",
                caller = name, message = detail, x = x, y = y
            }) then
                MP.SendChatMessage(pid, "RoleCAD: call queued. Contact dispatch if there is no response.")
                return 1
            end
            break
        end
    end
    MP.SendChatMessage(pid, "RoleCAD: queue unavailable. Contact dispatch directly.")
    return 1
end

function RoleCADLeft(pid)
    nextCall[pid] = nil
end

function onInit()
    if not FS.IsDirectory(folder) then FS.CreateDirectory(folder) end
    MP.RegisterEvent("onChatMessage", "RoleCADChat")
    MP.RegisterEvent("onPlayerDisconnect", "RoleCADLeft")
    MP.RegisterEvent("RoleCADHeartbeat", "RoleCADHeartbeat")
    MP.CreateEventTimer("RoleCADHeartbeat", 15000)
    RoleCADHeartbeat()
end
