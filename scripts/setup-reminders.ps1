# One-time setup for Mission reminders. Run it yourself in PowerShell.
# It creates a new CRON_SECRET, saves it in Vercel, redeploys the CURRENT live
# version, and copies the Supabase SQL to your clipboard. The secret is never
# printed or written to a file.

Set-Location (Split-Path $PSScriptRoot)

$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$secret = -join ($bytes | ForEach-Object { $_.ToString("x2") })

Write-Host "1/3 Saving the new CRON_SECRET in Vercel..."
vercel env update CRON_SECRET --value $secret --yes
if ($LASTEXITCODE -ne 0) { Write-Host "Vercel did not accept it. Nothing else was changed."; return }

Write-Host "2/3 Redeploying the live site so it picks up the new value..."
vercel redeploy www.kidsxtra.cc --target production
if ($LASTEXITCODE -ne 0) { Write-Host "Redeploy failed. Run this script again."; return }

$store = @"
do `$`$
declare existing uuid;
begin
  select id into existing from vault.secrets where name = 'cron_secret';
  if existing is null then
    perform vault.create_secret('$secret', 'cron_secret');
  else
    perform vault.update_secret(existing, '$secret');
  end if;
end `$`$;

"@
$schedule = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "schedule-reminders.sql")
Set-Clipboard -Value ($store + $schedule)

Write-Host "3/3 The SQL is on your clipboard and the Supabase SQL editor is opening."
Write-Host "    Paste it with Ctrl+V and click Run."
Start-Process "https://supabase.com/dashboard/project/ziucbrccraqnemqwinmy/sql/new"
Read-Host "Press Enter after it has run, to clear your clipboard"
Set-Clipboard -Value " "
Write-Host "Done. Reminders are checked every 5 minutes."
