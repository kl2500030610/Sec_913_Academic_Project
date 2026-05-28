import os
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
import httpx

app = FastAPI(
    title="Discussion Forum API Gateway",
    description="Unified API Gateway proxying requests to Spring Boot (SQL) and Node.js (NoSQL) microservices.",
    version="1.0.0"
)

# CORS configuration to allow all requests from frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Read downstream service hosts from environment variables
SPRING_BACKEND_URL = os.getenv("SPRING_BACKEND_URL", "http://localhost:8081")
NODE_BACKEND_URL = os.getenv("NODE_BACKEND_URL", "http://localhost:3000")

# Reuse a single AsyncClient connection pool for maximum performance
client = httpx.AsyncClient()

@app.on_event("shutdown")
async def shutdown_event():
    await client.aclose()

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "services": {
            "gateway": "UP",
            "spring_backend": SPRING_BACKEND_URL,
            "node_backend": NODE_BACKEND_URL
        }
    }

@app.api_route("/api/v1/sql/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def proxy_to_spring(path: str, request: Request):
    """
    Routes requests with prefix /api/v1/sql/* to Spring Boot backend at http://backend-spring:8081/api/*
    Strips '/api/v1/sql' prefix and redirects downstream.
    """
    url = f"{SPRING_BACKEND_URL}/api/{path}"
    
    # Extract request elements
    params = dict(request.query_params)
    body = await request.body()
    
    # Read header in FastAPI
    auth_header = request.headers.get("Authorization")
    if auth_header:
        print(f"API Gateway: Read Authorization header: {auth_header[:30]}...")
    
    # Filter out host header to avoid reverse proxy host conflicts
    headers = {k: v for k, v in request.headers.items() if k.lower() != 'host'}
    if auth_header:
        headers["Authorization"] = auth_header
    
    try:
        response = await client.request(
            method=request.method,
            url=url,
            headers=headers,
            params=params,
            content=body,
            timeout=30.0
        )
        
        # Exclude transfer-encoding headers that might interfere with HTTP protocol
        excluded_headers = ['content-encoding', 'transfer-encoding', 'connection', 'keep-alive']
        resp_headers = {k: v for k, v in response.headers.items() if k.lower() not in excluded_headers}
        
        return Response(
            content=response.content,
            status_code=response.status_code,
            headers=resp_headers
        )
    except httpx.RequestError as exc:
        print(f"HTTP Connection Exception proxying to SQL layer: {exc}")
        return Response(
            content=f"Gateway Error: Unable to connect to Spring SQL service. {str(exc)}", 
            status_code=502
        )

@app.api_route("/api/v1/nosql/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def proxy_to_node(path: str, request: Request):
    """
    Routes requests with prefix /api/v1/nosql/* to Node.js backend at http://backend-node:3000/api/nosql/*
    Transforms path appropriately.
    """
    url = f"{NODE_BACKEND_URL}/api/nosql/{path}"
    
    params = dict(request.query_params)
    body = await request.body()
    
    # Read header in FastAPI
    auth_header = request.headers.get("Authorization")
    if auth_header:
        print(f"API Gateway (NoSQL): Read Authorization header: {auth_header[:30]}...")
        
    headers = {k: v for k, v in request.headers.items() if k.lower() != 'host'}
    if auth_header:
        headers["Authorization"] = auth_header
    
    try:
        response = await client.request(
            method=request.method,
            url=url,
            headers=headers,
            params=params,
            content=body,
            timeout=60.0 # Allow longer timeout for model downloads and embedding generations
        )
        
        excluded_headers = ['content-encoding', 'transfer-encoding', 'connection', 'keep-alive']
        resp_headers = {k: v for k, v in response.headers.items() if k.lower() not in excluded_headers}
        
        return Response(
            content=response.content,
            status_code=response.status_code,
            headers=resp_headers
        )
    except httpx.RequestError as exc:
        print(f"HTTP Connection Exception proxying to NoSQL layer: {exc}")
        return Response(
            content=f"Gateway Error: Unable to connect to Node NoSQL service. {str(exc)}", 
            status_code=502
        )
