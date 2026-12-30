; Instalador do Windows (spec 008). Gerado por: npm run empacotar -- --os win --instalador
; Parâmetros vindos do empacotador: AppVersion, SourceDir (pasta com node\ e app\), OutputDir, IconFile.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

[Setup]
AppId={{6F2C9A61-6C1E-4B8E-9C2D-7A1B5E3F0A11}
AppName=Kajiokê
AppVersion={#AppVersion}
AppVerName=Kajiokê {#AppVersion}
AppPublisher=Kajiokê
AppPublisherURL=https://github.com/mukajihh/kajioke
DefaultDirName={localappdata}\Programs\Kajioke
DefaultGroupName=Kajiokê
; Sem isto, a atualização manteria a pasta "Karaokê Central" no Menu Iniciar (spec 017)
UsePreviousGroup=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir={#OutputDir}
OutputBaseFilename=Kajioke-Setup-{#AppVersion}-x64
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
Name: "semcards"; Description: "Esconder na TV os cards do fim dos vídeos (extensão do navegador, ativada num passo a passo)"; GroupDescription: "Opcional:"; Flags: unchecked

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#IconFile}"; DestDir: "{app}"; DestName: "icone.ico"; Flags: ignoreversion

[InstallDelete]
; Atualização: apaga o app antigo (os dados ficam em %APPDATA%\Karaoke Central)
Type: filesandordirs; Name: "{app}\app"
; Atalhos com o nome antigo, até a 1.1.0 (spec 017)
Type: files; Name: "{userprograms}\Karaokê Central\Karaokê Central.lnk"
Type: files; Name: "{userprograms}\Karaokê Central\Instalar separação de voz.lnk"
Type: files; Name: "{userprograms}\Karaokê Central\Liberar no firewall.lnk"
Type: files; Name: "{userprograms}\Karaokê Central\Desinstalar Karaokê Central.lnk"
Type: dirifempty; Name: "{userprograms}\Karaokê Central"
Type: files; Name: "{userdesktop}\Karaokê Central.lnk"

[Icons]
Name: "{group}\Kajiokê"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Abre o karaokê e a tela da TV"
Name: "{group}\Instalar separação de voz"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\separacao-app.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Opcional: separa voz e banda das músicas (baixa ~5 GB)"
Name: "{group}\Esconder os cards do YouTube"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"" --extensao"; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Opcional: extensão do navegador para a tela da TV"
Name: "{group}\Liberar no firewall"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\liberar-rede.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Comment: "Se os celulares não conectarem"
Name: "{group}\Desinstalar Kajiokê"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Kajiokê"; Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"""; WorkingDir: "{app}\app"; IconFilename: "{app}\icone.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"" --extensao"; WorkingDir: "{app}\app"; Description: "Abrir o Kajiokê e ativar a extensão agora"; Flags: nowait postinstall skipifsilent; Tasks: semcards
Filename: "{app}\node\node.exe"; Parameters: """{app}\app\scripts\iniciar.js"""; WorkingDir: "{app}\app"; Description: "Abrir o Kajiokê agora"; Flags: nowait postinstall skipifsilent; Tasks: not semcards
