-- SPDX-License-Identifier: GPL-3.0-only
-- Shared by the three Lua releases. Each archive works on its own.
function RoleCADStart(game)
    RoleCADStart = nil
    local active, sessions, cooldown = {}, {}, {}
    local dutyRevision = 0
    local errors = {
        unlinked = 'Link your account first with cadlink.',
        noDepartment = 'Ask your administrator to assign a department.',
        offDuty = 'Start your shift with cadduty on.',
        code = 'Invalid or expired link code.',
        limit = 'Too many requests. Please wait.'
    }

    local function leave(player)
        local id = sessions[player]
        sessions[player], cooldown[player] = nil, nil
        if id and active[id] then
            active[id] = nil
            dutyRevision = dutyRevision + 1
            game.post('leave', { id = id }, function() end)
        end
    end
    game.onLeave(leave)

    local function identify(player)
        local id, name = game.identity(player)
        if sessions[player] and sessions[player] ~= id then leave(player) end
        sessions[player] = id
        return id, name
    end

    local function position(player)
        local x, y, label = game.position(player)
        if x and y and math.abs(x) <= 20000 and math.abs(y) <= 20000 then
            return { x = x, y = y, location = ('%s (%.0f, %.0f)'):format(label, x, y) }
        end
        return {}
    end

    local pending, connected, failures, skip = nil, nil, 0, 0
    game.every(5, function()
        if skip > 0 then skip = skip - 1 return end
        local now = game.time()
        if pending and now >= pending and now - pending < 30 then return end
        pending = now
        local players, units = game.players(), {}
        for _, player in ipairs(players) do
            local id = identify(player)
            if id and active[id] and #units < 512 then
                local point = position(player)
                if point.x then
                    point.id = id
                    units[#units + 1] = point
                end
            end
        end
        -- An empty Lua table can encode as {}. Omit units until we have an array.
        local sentRevision = dutyRevision
        game.post('heartbeat', {
            version = '0.1.0', framework = game.platform, players = #players,
            units = #units > 0 and units or nil
        }, function(reply)
            if pending ~= now then return end
            pending = nil
            local ok = type(reply) == 'table' and type(reply.units) == 'table'
            if ok ~= connected then
                game.log(ok and 'Connected.' or 'Heartbeat failed. Check the key, game and HTTPS access.')
                connected = ok
            end
            -- A delayed response must not restore a shift that just ended.
            if not ok then
                active = {}
            elseif sentRevision == dutyRevision then
                active = reply.units
            end
            failures = ok and 0 or math.min(failures + 1, 4)
            skip = math.min(2 ^ failures, 12) - 1
        end)
    end)

    local function command(name, seconds, build)
        game.command(name, function(player, args)
            local id, display = identify(player)
            if not id then return game.tell(player, 'Sign in to your game account and select a character first.') end
            local now = game.time()
            local times = cooldown[player] or {}
            if times[name] and now >= times[name] and now - times[name] < seconds then
                return game.tell(player, 'Please wait before repeating that command.')
            end
            local action, data, message = build(player, args, id, display)
            if not action then return game.tell(player, data) end
            cooldown[player], times[name] = times, now
            game.post(action, data, function(reply)
                if type(reply) ~= 'table' or reply.error then
                    if sessions[player] == id then
                        game.tell(player, type(reply) == 'table' and errors[reply.error] or 'Request failed. Check the server connection.')
                    end
                    return
                end
                if sessions[player] ~= id then
                    if action == 'duty' and reply.on then game.post('leave', { id = id }, function() end) end
                    return
                end
                if action == 'duty' then
                    active[id] = reply.on or nil
                    dutyRevision = dutyRevision + 1
                end
                game.tell(player, message .. (reply.number and ' #' .. reply.number or ''))
            end)
        end)
    end

    command('cadlink', 5, function(_, args, id)
        local code = (args[1] or ''):upper()
        if #args ~= 1 or #code ~= 6 or not code:match('^[A-HJ-NP-Z2-9]+$') then
            return nil, 'Usage: cadlink CODE'
        end
        return 'link', { id = id, code = code }, 'Linked.'
    end)

    command('cadduty', 2, function(_, args, id, name)
        if args[1] ~= 'on' and args[1] ~= 'off' then return nil, 'Usage: cadduty on|off' end
        local on = args[1] == 'on'
        return 'duty', { player = { id = id, name = name }, on = on }, on and 'On duty.' or 'Off duty.'
    end)

    local statuses = { available = true, enroute = true, onscene = true, busy = true, transport = true, ['break'] = true }
    command('cadstatus', 2, function(_, args, id)
        if not statuses[args[1]] then return nil, 'Usage: cadstatus available|enroute|onscene|busy|transport|break' end
        return 'status', { id = id, status = args[1] }, 'Status updated.'
    end)

    command('cadpanic', 20, function(player, _, id)
        local data = position(player)
        data.id = id
        return 'panic', data, 'Panic sent.'
    end)

    command('cad911', 20, function(player, args, _, name)
        local text = table.concat(args, ' ')
        if not text:find('%S') or #text > 500 then return nil, 'Usage: cad911 MESSAGE (1 to 500 bytes)' end
        local data = position(player)
        data.framework, data.caller, data.body = game.platform, name, text
        data.targets = { 'police', 'ems', 'fire' }
        return 'call', data, 'Call sent.'
    end)
end
