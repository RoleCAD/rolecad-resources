fx_version 'cerulean'
game 'rdr3'
rdr3_warning 'I acknowledge that this is a prerelease build of RedM, and I am aware my resources *will* become incompatible once RedM ships.'

name 'rolecad-redm'
author 'RoleCAD'
description 'Dispatch calls and duty tracking for RedM'
version '0.1.0'
repository 'https://github.com/RoleCAD/rolecad-resources'

dependency '/onesync'
server_scripts { 'protocol.lua', 'server.lua' }
client_script 'client.lua'
