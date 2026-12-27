-- SPDX-License-Identifier: GPL-3.0-only
local file = fileOpen('rolecad_key.txt', true)
local config = file and fileRead(file, 256)
if file then fileClose(file) end
local key, tag = (config or ''):match('^%s*(rcad_[%w_-]+)%s+([%w-]+)%s*$')
if not key or #tag > 24 then
    outputServerLog('[RoleCAD] Put the server key and a unique server tag in rolecad_key.txt. See README.md.')
    return
end
if not hasObjectPermissionTo(getThisResource(), 'function.fetchRemote', false) then
    outputServerLog('[RoleCAD] Allow the function.fetchRemote ACL request and restart rolecad-mta.')
    return
end

RoleCADStart({
    platform = 'mta',
    identity = function(player)
        local account = getPlayerAccount(player)
        if not account or isGuestAccount(account) then return end
        local id = getAccountID(account)
        if not id then return end
        return 'mta:acct_' .. tag .. '_' .. id, getPlayerName(player):gsub('#%x%x%x%x%x%x', '')
    end,
    players = function() return getElementsByType('player') end,
    position = function(player)
        local x, y, z = getElementPosition(player)
        return x, y, getZoneName(x, y, z) or 'San Andreas'
    end,
    post = function(action, data, done)
        -- MTA wraps its JSON in a one-element array. The HTTP API expects the object.
        local request = fetchRemote('https://rolecad.app/api/game/' .. action, {
            method = 'POST', queueName = 'rolecad', connectionAttempts = 1, connectTimeout = 10000,
            maxRedirects = 0, postData = toJSON(data, true):sub(2, -2),
            headers = { ['Content-Type'] = 'application/json', Authorization = 'Bearer ' .. key }
        }, function(body, info)
            -- A late duty confirmation can require a second request after logout.
            -- MTA forbids nested fetchRemote calls inside this callback.
            local reply = info.success and info.statusCode == 200 and fromJSON(body) or nil
            setTimer(function() done(reply) end, 50, 1)
        end)
        if not request then done(nil) end
    end,
    tell = function(player, text)
        if isElement(player) then outputConsole('[RoleCAD] ' .. text, player) end
    end,
    log = function(text) outputServerLog('[RoleCAD] ' .. text) end,
    time = function() return getTickCount() / 1000 end,
    every = function(seconds, tick) setTimer(tick, seconds * 1000, 0) end,
    command = function(name, run)
        addCommandHandler(name, function(player, _, ...)
            if isElement(player) and getElementType(player) == 'player' then run(player, { ... }) end
        end)
    end,
    onLeave = function(leave)
        addEventHandler('onPlayerQuit', root, function() leave(source) end)
        addEventHandler('onPlayerLogout', root, function() leave(source) end)
    end
})
