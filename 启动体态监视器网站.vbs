Set shell = CreateObject("WScript.Shell")
Set files = CreateObject("Scripting.FileSystemObject")
root = files.GetParentFolderName(WScript.ScriptFullName)
appFolder = files.BuildPath(root, "desktop-posture")
launcher = files.BuildPath(appFolder, "node_modules\electron\dist\electron.exe")
shell.CurrentDirectory = appFolder
shell.Environment("PROCESS")("POSTURE_FULL") = "1"
shell.Run Chr(34) & launcher & Chr(34) & " .", 0, False
