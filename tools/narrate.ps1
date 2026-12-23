param([Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$sourceFile = Join-Path $PSScriptRoot '../content/passages.json'
$passages = Get-Content -LiteralPath $sourceFile -Raw -Encoding UTF8 | ConvertFrom-Json
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voice.SelectVoice('Microsoft Zira Desktop')
    $voice.Rate = -1
    foreach ($passage in $passages) {
        for ($i = 0; $i -lt $passage.verses.Count; $i++) {
            $wav = Join-Path $OutputDirectory ("{0}-{1}.wav" -f $passage.id, $i)
            $voice.SetOutputToWaveFile($wav)
            $voice.Speak($passage.verses[$i])
            $voice.SetOutputToNull()
        }
    }
} finally {
    $voice.Dispose()
}
