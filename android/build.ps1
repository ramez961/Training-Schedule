# Builds the test APK without Gradle or Android Studio.
# Needs: JDK 17, Android build-tools 35 and platform 35, unpacked anywhere.
#   .\build.ps1 -Jdk <folder> -BuildTools <folder> -Platform <folder with android.jar>
param([Parameter(Mandatory)][string]$Jdk, [Parameter(Mandatory)][string]$BuildTools, [Parameter(Mandatory)][string]$Platform,
      [int]$VersionCode = 1, [string]$VersionName = '0.1-test')
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$work = Join-Path $here 'build\work'
$key = Join-Path $here 'signing\test.keystore'
$apk = Join-Path $here 'build\FORM-test.apk'
$jar = Join-Path $Platform 'android.jar'
function Invoke-Tool([string]$Exe, [string[]]$Arguments) {
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$(Split-Path $Exe -Leaf) failed with code $LASTEXITCODE" }
}
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
foreach ($d in "$work\res\drawable", "$work\gen", "$work\classes", "$work\dex", (Split-Path $key)) { New-Item -ItemType Directory -Force $d | Out-Null }
Copy-Item "$here\res\*" "$work\res" -Recurse -Force
Copy-Item "$here\..\assets\icon-maskable-512.png" "$work\res\drawable\mark.png"

Invoke-Tool "$BuildTools\aapt2.exe" @('compile', '--dir', "$work\res", '-o', "$work\res.zip")
Invoke-Tool "$BuildTools\aapt2.exe" @('link', '-I', $jar, '--manifest', "$here\AndroidManifest.xml", '--java', "$work\gen",
  '--custom-package', 'com.formathletic.training', '--min-sdk-version', '26', '--target-sdk-version', '35',
  '--version-code', "$VersionCode", '--version-name', $VersionName, '-o', "$work\base.apk", "$work\res.zip")
$sources = Get-ChildItem "$here\src", "$work\gen" -Recurse -Filter *.java | ForEach-Object FullName
Invoke-Tool "$Jdk\bin\javac.exe" (@('-nowarn', '-Xlint:-options', '-encoding', 'UTF-8', '-source', '11', '-target', '11', '-classpath', $jar, '-d', "$work\classes") + $sources)
$classes = Get-ChildItem "$work\classes" -Recurse -Filter *.class | ForEach-Object FullName
Invoke-Tool "$Jdk\bin\java.exe" (@('-cp', "$BuildTools\lib\d8.jar", 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', $jar, '--output', "$work\dex") + $classes)

Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::Open("$work\base.apk", 'Update')
[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$work\dex\classes.dex", 'classes.dex') | Out-Null
$zip.Dispose()
Invoke-Tool "$BuildTools\zipalign.exe" @('-f', '-p', '4', "$work\base.apk", $apk)

# Test key only. Keep signing\ so a newer test APK installs over the old one. A store release needs its own key.
if (-not (Test-Path $key)) {
  Invoke-Tool "$Jdk\bin\keytool.exe" @('-genkeypair', '-keystore', $key, '-storepass', 'android', '-alias', 'test', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=FORM Test')
}
Invoke-Tool "$Jdk\bin\java.exe" @('-jar', "$BuildTools\lib\apksigner.jar", 'sign', '--ks', $key, '--ks-pass', 'pass:android', $apk)
Invoke-Tool "$Jdk\bin\java.exe" @('-jar', "$BuildTools\lib\apksigner.jar", 'verify', '--print-certs', $apk)
Get-Item $apk | Select-Object FullName, Length
