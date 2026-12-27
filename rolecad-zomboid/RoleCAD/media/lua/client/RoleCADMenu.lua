-- SPDX-License-Identifier: GPL-3.0-only
local function requestHelp(player)
    if player and not player:isDead() then
        sendClientCommand(player, "RoleCAD", "rescue", {})
    end
end

local function addOption(index, context, _, test)
    if test or not isClient() then return end
    local player = getSpecificPlayer(index)
    if player and not player:isDead() then
        context:addOption("RoleCAD - Request rescue at my position", player, requestHelp)
    end
end

Events.OnFillWorldObjectContextMenu.Add(addOption)
