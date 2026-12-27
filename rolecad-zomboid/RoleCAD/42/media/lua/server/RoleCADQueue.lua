-- SPDX-License-Identifier: GPL-3.0-only
-- Only the dedicated server writes a small snapshot in its own Lua cache.
if not isServer() then return end

local calls, cooldown = {}, {}
local sequence, nextWrite = 0, 0
local failed = false

local function writeSnapshot(now)
    local players = getOnlinePlayers()
    if not players then return end
    while #calls > 0 and calls[1].at < now - 180 do table.remove(calls, 1) end
    for id, untilTime in pairs(cooldown) do
        if untilTime <= now then cooldown[id] = nil end
    end
    local writer
    if getModStorage then
        -- Build 42.23 and newer isolate ModStorage by mod ID.
        local storage = getModStorage("RoleCAD")
        if storage then writer = storage:writer("rolecad-zomboid.txt") end
    else
        writer = getFileWriter("rolecad-zomboid.txt", true, false)
    end
    if not writer then return false end
    local rows = { string.format("PZ1 %d %d", now, players:size()) }
    for _, call in ipairs(calls) do rows[#rows + 1] = call.row end
    -- A reader which catches the file mid-write ignores it until the next poll.
    writer:write(table.concat(rows, "\n") .. "\nEND\n")
    writer:close()
    return true
end

local function publish(now)
    nextWrite = now + 10
    local ok, written = pcall(writeSnapshot, now)
    if (not ok or not written) and not failed then
        print("[RoleCAD] Cannot write the rescue queue. Check server Lua cache permissions.")
    end
    failed = not ok or not written
end

local function tick()
    local now = getTimestamp()
    if now >= nextWrite then publish(now) end
end

-- Ignore the entire client arguments table. The sender and square come from the server.
local function receive(module, command, player)
    if module ~= "RoleCAD" or command ~= "rescue" or not player or player:isDead() then return end
    local id = player:getOnlineID()
    local square = player:getSquare()
    local now = getTimestamp()
    if not id or id < 0 or not square or (cooldown[id] and now < cooldown[id]) then return end
    local x, y, z = square:getX(), square:getY(), square:getZ()
    if math.abs(x) > 20000 or math.abs(y) > 20000 or math.abs(z) > 100 then return end
    cooldown[id] = now + 60
    sequence = sequence + 1
    if #calls >= 20 then table.remove(calls, 1) end
    calls[#calls + 1] = { at = now, row = string.format("%d %d %d %d %d", now, sequence, x, y, z) }
    publish(now)
end

Events.OnServerStarted.Add(tick)
Events.OnTick.Add(tick)
Events.OnClientCommand.Add(receive)
