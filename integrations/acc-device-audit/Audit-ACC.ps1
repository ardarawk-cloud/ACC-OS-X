# ACC Device Audit v0.2 — local, read-only; Windows PowerShell 5.1+.
[CmdletBinding()]
param([switch]$Android,[string]$OutputPath)
$ErrorActionPreference = 'Stop'
function MB($bytes) { [math]::Round(([double]$bytes / 1MB),1) }
$os=Get-CimInstance Win32_OperatingSystem
$cpu=@(Get-CimInstance Win32_Processor)
$ramTotal=[double]$os.TotalVisibleMemorySize*1024
$ramFree=[double]$os.FreePhysicalMemory*1024
$disks=@(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
  [ordered]@{drive=$_.DeviceID;total_mb=(MB $_.Size);free_mb=(MB $_.FreeSpace)}
})
$top=@(Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 | ForEach-Object {
  [ordered]@{name=$_.ProcessName;ram_mb=(MB $_.WorkingSet64)}
})
$report=[ordered]@{
 schema='acc.device.audit.v1';captured_at=[DateTime]::UtcNow.ToString('o')
 device_type='windows';mode='local_read_only';os=$os.Caption
 uptime_hours=[math]::Round(((Get-Date)-$os.LastBootUpTime).TotalHours,1)
 ram=[ordered]@{total_mb=(MB $ramTotal);available_mb=(MB $ramFree);used_percent=[math]::Round((1-$ramFree/$ramTotal)*100,1)}
 cpu=[ordered]@{logical_cores=($cpu|Measure-Object NumberOfLogicalProcessors -Sum).Sum;load_percent=($cpu|Measure-Object LoadPercentage -Average).Average}
 storage=$disks;top_processes_by_ram=$top
 android=[ordered]@{status='not_requested'}
}
if($Android){
 if(-not (Get-Command adb -ErrorAction SilentlyContinue)){ $report.android=@{status='adb_not_installed'} }
 else{
   $devices=@(& adb devices 2>$null | Where-Object {$_ -match '^\S+\s+device\s*$'})
   if($LASTEXITCODE -ne 0 -or $devices.Count -ne 1){$report.android=@{status='requires_exactly_one_authorized_device'}}
   else{
     $mem=@(& adb shell cat /proc/meminfo 2>$null)
     if($LASTEXITCODE -ne 0){$report.android=@{status='memory_read_failed'}}
     else{
       $values=@{}
       foreach($line in $mem){if($line -match '^(MemTotal|MemAvailable|SwapTotal|SwapFree):\s+(\d+)\s+kB'){$values[$Matches[1]]=[double]$Matches[2]}}
       $disk=@(& adb shell df -k /data 2>$null)
       $storage=$null
       if($LASTEXITCODE -eq 0 -and $disk.Count -ge 2){$line=$disk[-1].Trim();if($line -match '^\S+\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)%\s+/data\s*$'){$storage=@{total_mb=[math]::Round([double]$Matches[1]/1024,1);free_mb=[math]::Round([double]$Matches[3]/1024,1);used_percent=[int]$Matches[4]}}}
       $a=[ordered]@{status='captured';ram_total_mb=$null;ram_available_mb=$null;ram_used_percent=$null;storage=$storage}
       if($values.ContainsKey('MemTotal') -and $values.MemTotal -gt 0){$a.ram_total_mb=[math]::Round($values.MemTotal/1024,1);if($values.ContainsKey('MemAvailable')){$a.ram_available_mb=[math]::Round($values.MemAvailable/1024,1);$a.ram_used_percent=[math]::Round((1-$values.MemAvailable/$values.MemTotal)*100,1)}}
       $report.android=$a
     }
   }
 }
}
$json=$report|ConvertTo-Json -Depth 8
if($OutputPath){$json|Set-Content -LiteralPath $OutputPath -Encoding UTF8}
$json
