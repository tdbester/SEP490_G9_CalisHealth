# Dump exercise names/codes from the running MySQL database via JDBC (mysql-connector jar from ~/.m2).
$ErrorActionPreference = 'Stop'
$root = 'd:\capstone-gr9\SEP490_G9_CalisHealth'
$jar = Get-ChildItem "$env:USERPROFILE\.m2\repository\com\mysql\mysql-connector-j" -Recurse -Filter "mysql-connector-j-*.jar" |
    Where-Object { $_.Name -notmatch 'sources|javadoc' } | Select-Object -First 1
if (-not $jar) { throw 'mysql-connector jar not found' }

# read .env
$envMap = @{}
Get-Content "$root\.env" | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') { $envMap[$matches[1]] = $matches[2].Trim() }
}
$dbUser = $envMap['DB_USERNAME']; $dbPass = $envMap['DB_PASSWORD']
$dbName = if ($envMap['DB_NAME']) { $envMap['DB_NAME'] } else { 'calishealth' }
$dbHost = if ($envMap['DB_HOST']) { $envMap['DB_HOST'] } else { 'localhost' }
$dbPort = if ($envMap['DB_PORT']) { $envMap['DB_PORT'] } else { '3306' }

$javaSrc = @'
import java.sql.*;
import java.io.*;
public class DumpExercises {
  public static void main(String[] a) throws Exception {
    String url = "jdbc:mysql://" + a[0] + ":" + a[1] + "/" + a[2] + "?useSSL=false&allowPublicKeyRetrieval=true&characterEncoding=UTF-8";
    try (Connection c = DriverManager.getConnection(url, a[3], a[4]);
         Statement s = c.createStatement();
         ResultSet r = s.executeQuery("SELECT code, name, source FROM exercises ORDER BY id")) {
      StringBuilder sb = new StringBuilder("[");
      boolean first = true;
      while (r.next()) {
        if (!first) sb.append(",");
        first = false;
        sb.append("{\"code\":\"").append(esc(r.getString(1)))
          .append("\",\"name\":\"").append(esc(r.getString(2)))
          .append("\",\"source\":\"").append(esc(r.getString(3)))
          .append("\"}");
      }
      sb.append("]");
      try (Writer w = new OutputStreamWriter(new FileOutputStream(a[5]), "UTF-8")) { w.write(sb.toString()); }
    }
  }
  static String esc(String s) { return s == null ? "" : s.replace("\\","\\\\").replace("\"","\\\"").replace("\r"," ").replace("\n"," "); }
}
'@

$work = Join-Path $env:TEMP 'dump_exercises'
New-Item -ItemType Directory -Force -Path $work | Out-Null
Set-Content -Path "$work\DumpExercises.java" -Value $javaSrc -Encoding UTF8
[System.IO.File]::WriteAllText("$work\DumpExercises.java", $javaSrc, (New-Object System.Text.UTF8Encoding($false)))
& javac -d $work "$work\DumpExercises.java"
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }
$outJson = Join-Path $root 'client\scripts\_db_exercises.json'
$javaBin = Join-Path (Split-Path (Get-Command javac).Source) 'java.exe'
if (-not (Test-Path $javaBin)) { $javaBin = 'java' }
& $javaBin -cp "$work;$($jar.FullName)" DumpExercises $dbHost $dbPort $dbName $dbUser $dbPass $outJson
if ($LASTEXITCODE -ne 0) { throw 'java failed' }
Write-Output "Dumped to $outJson"
