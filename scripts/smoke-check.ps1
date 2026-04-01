param(
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$process = $null

try {
  $env:FORCE_MOCK_STORY_PROVIDER = "1"
  $env:FORCE_MOCK_IMAGE_PROVIDER = "1"
  $env:FORCE_MOCK_VIDEO_PROVIDER = "1"

  $process = Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev", "--", "--port", $Port `
    -WorkingDirectory $projectRoot `
    -PassThru

  $healthUrl = "http://127.0.0.1:$Port/api/health"
  $pipelineUrl = "http://127.0.0.1:$Port/api/pipeline"
  $projectsUrl = "http://127.0.0.1:$Port/api/projects"

  $ready = $false
  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Seconds 2

    try {
      $healthResponse = Invoke-RestMethod -Uri $healthUrl -Method Get
      if ($healthResponse.status -eq "ok") {
        $ready = $true
        break
      }
    } catch {
      continue
    }
  }

  if (-not $ready) {
    throw "Development server did not become ready in time."
  }

  $payload = @{
    title = "Runaway Live Room"
    genre = "Urban Suspense"
    tone = "High Tension Twist"
    audience = "Short Drama Audience"
    visualStyle = "Neon cyberpunk anime storyboard"
    episodeLength = 55
    targetPlatform = "Vertical short video"
    storySeed = "A struggling producer discovers that every traffic spike from a mystery system is linked to a real-world disappearance."
  } | ConvertTo-Json -Depth 4

  $pipelineResponse = Invoke-RestMethod `
    -Uri $pipelineUrl `
    -Method Post `
    -ContentType "application/json" `
    -Body $payload

  $badRequestPassed = $false
  try {
    Invoke-RestMethod `
      -Uri $pipelineUrl `
      -Method Post `
      -ContentType "application/json" `
      -Body '{"title":"Only title"}' | Out-Null
  } catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 400) {
      $badRequestPassed = $true
    }
  }

  if (-not $pipelineResponse.projectTitle) {
    throw "Pipeline response is missing projectTitle."
  }

  if (-not $pipelineResponse.scenes -or $pipelineResponse.scenes.Count -lt 4) {
    throw "Pipeline response did not return enough scenes."
  }

  if (-not $badRequestPassed) {
    throw "Pipeline validation check did not return HTTP 400 for invalid input."
  }

  $projectRecord = Invoke-RestMethod `
    -Uri $projectsUrl `
    -Method Post `
    -ContentType "application/json" `
    -Body $payload

  if (-not $projectRecord.projectId) {
    throw "Project creation did not return a projectId."
  }

  $projectId = $projectRecord.projectId
  $projectDetailUrl = "http://127.0.0.1:$Port/api/projects/$projectId"
  $projectCompleted = $false
  $projectDetail = $null

  for ($attempt = 0; $attempt -lt 12; $attempt++) {
    Start-Sleep -Milliseconds 900
    $projectDetail = Invoke-RestMethod -Uri $projectDetailUrl -Method Get
    if ($projectDetail.automation.status -eq "completed" -and $projectDetail.result) {
      $projectCompleted = $true
      break
    }
  }

  if (-not $projectCompleted) {
    throw "Automation project did not reach completed state in time."
  }

  Write-Host "Smoke check passed."
  Write-Host "Health status: $($healthResponse.status)"
  Write-Host "Project title: $($pipelineResponse.projectTitle)"
  Write-Host "Scene count: $($pipelineResponse.scenes.Count)"
  Write-Host "Automation project: $($projectDetail.projectTitle)"
  Write-Host "Automation status: $($projectDetail.automation.status)"
} finally {
  Remove-Item Env:FORCE_MOCK_STORY_PROVIDER -ErrorAction SilentlyContinue
  Remove-Item Env:FORCE_MOCK_IMAGE_PROVIDER -ErrorAction SilentlyContinue
  Remove-Item Env:FORCE_MOCK_VIDEO_PROVIDER -ErrorAction SilentlyContinue

  if ($process -and -not $process.HasExited) {
    Stop-Process -Id $process.Id -Force
  }
}
