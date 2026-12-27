-- SPDX-License-Identifier: GPL-3.0-only
local key = (file.Read('rolecad_key.txt', 'DATA') or ''):match('^%s*(rcad_[%w_-]+)%s*$')
if not key then
    print('[RoleCAD] Add the server key to garrysmod/data/rolecad_key.txt and restart.')
    return
end

include('rolecad/protocol.lua')
RoleCADStart({
    platform = 'gmod',
    identity = function(ply)
        if not ply:IsFullyAuthenticated() then return end
        local id = ply:SteamID64()
        if not id or id == '0' then return end
        return 'gmod:' .. id, ply:Nick()
    end,
    players = player.GetHumans,
    position = function(ply)
        local pos = ply:GetPos()
        return pos.x, pos.y, game.GetMap()
    end,
    post = function(action, data, done)
        local queued = HTTP({
            url = 'https://rolecad.app/api/game/' .. action,
            method = 'POST', headers = { Authorization = 'Bearer ' .. key },
            type = 'application/json', body = util.TableToJSON(data), timeout = 10,
            success = function(code, body) done(code == 200 and util.JSONToTable(body) or nil) end,
            failed = function() done(nil) end
        })
        if not queued then done(nil) end
    end,
    tell = function(ply, text)
        if IsValid(ply) then ply:PrintMessage(HUD_PRINTCONSOLE, '[RoleCAD] ' .. text .. '\n') end
    end,
    log = function(text) print('[RoleCAD] ' .. text) end,
    time = CurTime,
    every = function(seconds, tick) timer.Create('RoleCADHeartbeat', seconds, 0, tick) end,
    command = function(name, run)
        concommand.Add(name, function(ply, _, args)
            if IsValid(ply) and not ply:IsBot() then run(ply, args) end
        end)
    end,
    onLeave = function(leave) hook.Add('PlayerDisconnected', 'RoleCADLeave', leave) end
})
