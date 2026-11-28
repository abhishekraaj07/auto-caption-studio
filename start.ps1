# Launch Auto-Caption Studio (FastAPI backend on :8000 + React Vite frontend on :5173)
$ErrorActionPreference = "Stop"

$backend = Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory "$PSScriptRoot\backend" -PassThru
$frontend = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory "$PSScriptRoot\frontend" -PassThru

Write-Host "Auto-Caption Studio running!" -ForegroundColor Green
Write-Host "  Frontend (React + Vite): http://localhost:5173"
Write-Host "  Backend (FastAPI):       http://127.0.0.1:8000"
Write-Host "Press Enter to stop both servers..."
Read-Host

Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $frontend.Id -Force -ErrorAction SilentlyContinue
