-- SPDX-License-Identifier: GPL-3.0-only
local key = GetConvar('rolecad_key', '')
if not key:match('^rcad_[%w_-]+$') then
    print('[RoleCAD] Set rolecad_key in server.cfg and restart rolecad-redm.')
    return
end
local vorp = GetConvar('rolecad_vorp', 'false') == 'true'

local function identity(player)
    local license = GetPlayerIdentifierByType(player, 'license')
    local hash = license and license:match('^license:(%x+)$')
    if not hash then return end
    if not vorp then return 'redm:' .. hash, GetPlayerName(player) end

    -- Never fall back to another identity while the framework is restarting.
    if GetResourceState('vorp_core') ~= 'started' then return end
    local user = exports.vorp_core:GetCore().getUser(player)
    local character = user and user.getUsedCharacter
    if not character or not character.charIdentifier then return end
    return 'redm:' .. hash .. '_' .. character.charIdentifier,
        (character.firstname or '') .. ' ' .. (character.lastname or '')
end

RoleCADStart({
    platform = 'redm',
    identity = identity,
    players = function()
        local players = GetPlayers()
        for i, id in ipairs(players) do players[i] = tonumber(id) end
        return players
    end,
    position = function(player)
        local ped = GetPlayerPed(player)
        if ped == 0 or not DoesEntityExist(ped) then return end
        local pos = GetEntityCoords(ped)
        return pos.x, pos.y, 'RedM'
    end,
    post = function(action, data, done)
        PerformHttpRequest('https://rolecad.app/api/game/' .. action, function(status, body)
            if status ~= 200 then return done(nil) end
            local ok, reply = pcall(json.decode, body)
            done(ok and reply or nil)
        end, 'POST', json.encode(data), {
            ['Content-Type'] = 'application/json', Authorization = 'Bearer ' .. key
        }, { followLocation = false })
    end,
    tell = function(player, text) TriggerClientEvent('rolecad-redm:notice', player, text) end,
    log = function(text) print('[RoleCAD] ' .. text) end,
    time = function() return GetGameTimer() / 1000 end,
    every = function(seconds, tick)
        CreateThread(function()
            while true do
                Wait(seconds * 1000)
                tick()
            end
        end)
    end,
    command = function(name, run)
        RegisterCommand(name, function(player, args)
            if player > 0 then run(player, args) end
        end, false)
    end,
    onLeave = function(leave)
        AddEventHandler('playerDropped', function() leave(tonumber(source)) end)
    end
})
