@echo off
title DevVerse - Start Local Services
echo ==========================================================
echo       DevVerse Local Microservices Startup (No Docker)
echo ==========================================================
echo.

:: 1. Start Spring Boot SQL backend
echo [1/4] Launching Spring Boot SQL Backend (Port 8081)...
start "DevVerse - Spring Boot" cmd /k "cd backend-spring && gradlew.bat bootRun"

:: 2. Start Node.js MongoDB backend
echo [2/4] Launching Node.js Backend (Port 3000)...
start "DevVerse - Node.js Backend" cmd /k "cd backend-node && npm install && npm start"

:: 3. Start FastAPI API Gateway
echo [3/4] Launching FastAPI API Gateway (Port 8000)...
start "DevVerse - FastAPI Gateway" cmd /k "cd api-gateway && pip install -r requirements.txt && uvicorn app.main:app --host 127.0.0.1 --port 8000"

:: 4. Start React Frontend (Vite)
echo [4/4] Launching Vite React Web App...
start "DevVerse - React Frontend" cmd /k "cd frontend && npm install && npm run dev"

echo.
echo ==========================================================
echo  All 4 microservices are starting up in separate windows!
echo  - Spring Boot API: http://127.0.0.1:8081
echo  - Node.js Backend: http://127.0.0.1:3000
echo  - FastAPI Gateway: http://127.0.0.1:8000
echo  - React Frontend:  http://localhost:5173 (Open this in browser)
echo.
echo  * Ensure your local PostgreSQL is running and seeded.
echo  * Ensure local MongoDB is active (or update MONGO_URI).
echo ==========================================================
pause
