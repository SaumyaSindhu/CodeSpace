from fastapi import FastAPI

app = FastAPI()

@app.get("/api/status/healthz")
def health():
    return {"status": "ok"} 