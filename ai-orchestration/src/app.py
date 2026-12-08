from fastapi import FastAPI
from .routes.agent_routes import agent_router

app = FastAPI()

@app.get("/api/status/healthz")
def health():
    return {"status": "ok"}

app.include_router(agent_router, prefix="/api/ai")