' Starts the print helper with no console window. Put a shortcut to this file in shell:startup.
Set shell = CreateObject("WScript.Shell")
folder = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = folder
shell.Run "cmd /c node server.js >> helper.log 2>&1", 0, False
