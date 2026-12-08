from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from ..agents.code_agent import agent
from ..agents.tools import AgentContext
import traceback

agent_router = APIRouter()


class AgentRequest(BaseModel):
    message: str
    projectId: str


@agent_router.post("/invoke")
async def invoke_agent(request: AgentRequest):
    try:
        response = await agent.ainvoke(
            {
                "messages": [
                    {
                        "role": "user",
                        "content": request.message
                    }
                ]
            },
            context=AgentContext(
                projectId=request.projectId
            )
        )

        return {"response": response}

    except Exception as error:
        print("Error invoking agent:", error)
        traceback.print_exc()

        return JSONResponse(
            status_code=500,
            content={"error": "Failed to invoke agent"}
        )