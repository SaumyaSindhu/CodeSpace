from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from ..agents.code_agent import agent
from ..agents.tools import AgentContext
from langchain_core.messages import AIMessage
import traceback

agent_router = APIRouter()


class AgentRequest(BaseModel):
    message: str
    projectId: str


@agent_router.post("/invoke")
async def invoke_agent(request: AgentRequest):

    async def generate():
        try:
            last_state = None

            async for mode, chunk in agent.astream(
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
                stream_mode=["custom", "values"]
            ):
                if mode == "custom":
                    print(chunk)
                    yield f"data: {chunk.rstrip()}\n\n"

                elif mode == "values":
                    last_state = chunk

            if last_state:
                for message in reversed(last_state["messages"]):
                    if isinstance(message, AIMessage) and not message.tool_calls:
                        if message.text:
                            for line in message.text.splitlines():
                                yield f"data: {line}\n"
                            yield "\n"
                            break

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