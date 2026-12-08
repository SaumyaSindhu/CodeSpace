from fastapi import APIRouter
from fastapi.responses import StreamingResponse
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

    async def generate():
        try:
            async for chunk in agent.astream(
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
                ),
                stream_mode="custom"
            ):
                print(chunk)

                yield f"data: {chunk.rstrip()}\n\n"

        except Exception as error:
            print("Error invoking agent:", error)
            traceback.print_exc()

            yield "event: error\ndata: Failed to invoke agent\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )