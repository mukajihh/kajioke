; Instalador do Windows (spec 008). Gerado por: npm run empacotar -- --os win --instalador
; Parâmetros vindos do empacotador: AppVersion, SourceDir (pasta com node\ e app\), OutputDir, IconFile.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

[Setup]
AppId={{6F2C9A61-6C1E-4B8E-9C2D-7A1B5E3F0A11}
AppName=Karaokê Central
AppVersion={#AppVersion}
AppVerName=Karaokê Central {#AppVersion}
AppPublisher=Karaokê Central
AppPublisherURL=https://github.com/mukajihh/karaoke-central
DefaultDirName={localappdata}\Programs\Karaoke Central
DefaultGroupName=Karaokê Central
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir={#OutputDir}
OutputBaseFilename=KaraokeCentral-Setup-{#AppVersion}-x64
SetupIconFile={#IconFile}
UninstallDisplayIcon={app}\icone.ico
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes

[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar atalho na Área de Trabalho"; GroupDescription: "Atalhos:"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#IconFile}"; DestDir: "{app}"; DestName: "icone.ico"; Flags: ignoreversion

[InstallDelete]
; Atualização: apaga o app antigo (os dados ficam em %APPDATA%\Karaoke Central)
Type: filesandordirs; Name: "{app}\app"

[Icons]
Name: "{group}\Karaokê Central"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Abre o karaokê e a tela da TV"
Name: "{group}\Instalar separação de voz"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\separacao-app.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Opcional: separa voz e banda das músicas (baixa ~5 GB)"
Name: "{group}\Liberar no firewall"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\liberar-rede.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Se os celulares não conectarem"
Name: "{group}\Desinstalar Karaokê Central"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Karaokê Central"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"""; WorkingDir: "{app}\app"; Description: "Abrir o Karaokê Central agora"; Flags: nowait postinstall skipifsilent
