-- SPDX-License-Identifier: GPL-3.0-only
RegisterNetEvent('rolecad-redm:notice', function(message)
    if source == 65535 then print('[RoleCAD] ' .. message) end
end)
