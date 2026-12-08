from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from ..agents.code_agent import agent
import traceback

agent_router = APIRouter()


class AgentRequest(BaseModel):
    messages: list[dict]


@agent_router.post("/invoke")
async def invoke_agent(request: AgentRequest):
    try:
        messages = request.messages

        response = await agent.ainvoke({
            "messages": messages
        })

        return {"response": response}

    except Exception as error:
        print("Error invoking agent:", error)
        traceback.print_exc()

        return JSONResponse(
            status_code=500,
            content={"error": "Failed to invoke agent"}
        )