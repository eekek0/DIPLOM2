$base = "http://localhost:18080"
$ErrorActionPreference = "Stop"

function Test-Status($name, $method, $url, $expected, $headers = @{}, $body = $null) {
  try {
    $params = @{ Uri = $url; Method = $method; Headers = $headers; UseBasicParsing = $true }
    if ($body) { $params.Body = ($body | ConvertTo-Json); $params.ContentType = "application/json" }
    $r = Invoke-WebRequest @params
    $ok = $expected -contains $r.StatusCode
    Write-Host ("[$(if ($ok) {'OK'} else {'FAIL'})] {0} {1} -> {2}" -f $method, $name, $r.StatusCode)
    if (-not $ok) { throw "Expected $($expected -join ',') got $($r.StatusCode)" }
    return $r
  } catch {
    $code = $_.Exception.Response.StatusCode.value__
    $ok = $expected -contains $code
    Write-Host ("[$(if ($ok) {'OK'} else {'FAIL'})] {0} {1} -> {2}" -f $method, $name, $code)
    if (-not $ok) { throw $_ }
    return $null
  }
}

Write-Host "=== Public endpoints ===" 
Test-Status "health" GET "$base/health" @(200)
Test-Status "public events" GET "$base/api/v1/public/events?page=1&pageSize=5" @(200)
$events = (Invoke-RestMethod "$base/api/v1/public/events?page=1&pageSize=1").items
$eventId = $events[0].id
Test-Status "public event" GET "$base/api/v1/public/events/$eventId" @(200)
Test-Status "public news" GET "$base/api/v1/public/news?page=1" @(200)
Test-Status "public donations" GET "$base/api/v1/public/donations/campaigns?page=1" @(200)
Test-Status "public volunteers" GET "$base/api/v1/public/volunteers?page=1" @(200)
Test-Status "public albums" GET "$base/api/v1/public/albums?page=1" @(200)
$albums = (Invoke-RestMethod "$base/api/v1/public/albums?page=1&pageSize=1").items
if ($albums.Count -gt 0) {
  $albumId = $albums[0].id
  $album = Invoke-RestMethod "$base/api/v1/public/albums/$albumId"
  if (-not $album.media) { throw "Public album missing media" }
  Write-Host "[OK] public album detail has media ($($album.media.Count) items)"
}
Test-Status "university student" GET "$base/api/v1/university/student-record/00001" @(200)
Test-Status "event comments" GET "$base/api/v1/events/$eventId/comments" @(200)

Write-Host "`n=== Auth ===" 
$login = Invoke-RestMethod -Method POST -Uri "$base/api/v1/auth/login" -ContentType "application/json" -Body (@{ email = "student1@portal.local"; password = "Pass123$" } | ConvertTo-Json)
$token = $login.accessToken
$h = @{ Authorization = "Bearer $token" }
Test-Status "me" GET "$base/api/v1/me" @(200) $h
Test-Status "participations" GET "$base/api/v1/me/participations?page=1" @(200) $h

$leaderLogin = Invoke-RestMethod -Method POST -Uri "$base/api/v1/auth/login" -ContentType "application/json" -Body (@{ email = "leader1@portal.local"; password = "Pass123$" } | ConvertTo-Json)
$lh = @{ Authorization = "Bearer $($leaderLogin.accessToken)" }
Test-Status "leader events" GET "$base/api/v1/events?page=1" @(200) $lh
Test-Status "statistics" GET "$base/api/v1/statistics/dashboard" @(200) $lh
Test-Status "reports list" GET "$base/api/v1/reports?page=1" @(200) $lh

Write-Host "`n=== Protected without token (expect 401) ===" 
Test-Status "me no auth" GET "$base/api/v1/me" @(401)
Test-Status "leader events no auth" GET "$base/api/v1/events?page=1" @(401)

Write-Host "`nAll smoke tests passed."
